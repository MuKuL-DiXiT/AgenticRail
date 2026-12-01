import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { prisma } from '../lib/prisma.js';
import { generateToken } from '../middlewares/auth.middleware.js';
import { sendOtpEmail } from '../services/email.service.js';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const IS_PRODUCTION = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
function handleServerError(res, context, err) {
    console.error(`[Auth Error:${context}]`, err?.message || err);
    if (!process.env.DATABASE_URL) {
        return res.status(503).json({ error: 'Server database is not configured (missing DATABASE_URL).' });
    }
    if (err?.message?.includes('JWT_SECRET')) {
        return res.status(503).json({ error: 'Server authentication is not configured (missing JWT_SECRET).' });
    }
    return res.status(500).json({ error: IS_PRODUCTION ? 'Internal server error' : err.message });
}
function sanitizeUser(user) {
    if (!user)
        return null;
    return {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        merchantProfile: user.merchantProfile ?? null,
        buyerProfile: user.buyerProfile ?? null,
        createdAt: user.createdAt,
    };
}
/**
 * Step 1: Check whether an email is already registered.
 */
export async function checkEmail(req, res) {
    try {
        const { email } = req.body;
        if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
            return res.status(400).json({ error: 'Valid email is required.' });
        }
        const trimmed = email.trim().toLowerCase();
        const existing = await prisma.user.findUnique({
            where: { email: trimmed },
            select: { id: true, name: true, role: true },
        });
        return res.json({
            exists: Boolean(existing),
            user: existing ? { name: existing.name, role: existing.role } : null,
        });
    }
    catch (err) {
        return handleServerError(res, 'checkEmail', err);
    }
}
/**
 * Step 2: Generate and dispatch a 6-digit OTP code for signups.
 */
export async function sendOtp(req, res) {
    try {
        const { email } = req.body;
        if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
            return res.status(400).json({ error: 'Valid email is required.' });
        }
        const trimmed = email.trim().toLowerCase();
        // Generate cryptographically random 6-digit code
        const code = crypto.randomInt(100000, 1000000).toString();
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes expiry
        // Delete existing OTPs for this email to avoid duplicates
        await prisma.otpVerification.deleteMany({
            where: { email: trimmed },
        });
        await prisma.otpVerification.create({
            data: {
                email: trimmed,
                code,
                expiresAt,
            },
        });
        if (!IS_PRODUCTION) {
            console.log(`\n🔑 [AUTH AGENT OTP DISPATCH] Verification code for ${trimmed}: ${code}\n`);
        }
        // Dispatch real email via SMTP
        await sendOtpEmail(trimmed, code);
        return res.json({
            success: true,
            message: `A 6-digit verification code has been dispatched.`,
            ...(!IS_PRODUCTION ? { devCode: code } : {}),
        });
    }
    catch (err) {
        return handleServerError(res, 'sendOtp', err);
    }
}
/**
 * Step 3: Verify the 6-digit OTP.
 */
export async function verifyOtp(req, res) {
    try {
        const { email, code } = req.body;
        if (!email || typeof email !== 'string' || !code) {
            return res.status(400).json({ error: 'Email and verification code are required.' });
        }
        const trimmed = email.trim().toLowerCase();
        const otpRecord = await prisma.otpVerification.findFirst({
            where: {
                email: trimmed,
                code: String(code).trim(),
                expiresAt: { gte: new Date() },
            },
        });
        if (!otpRecord) {
            return res.status(400).json({
                valid: false,
                error: 'Invalid or expired verification code. Please check or request a new code.',
            });
        }
        return res.json({ valid: true, message: 'Code verified successfully.' });
    }
    catch (err) {
        return handleServerError(res, 'verifyOtp', err);
    }
}
/**
 * Step 4: Register a new user with bcrypt-hashed password and role profile.
 */
export async function signup(req, res) {
    try {
        const { email, password, code, role, name, storeName, budgetMax } = req.body;
        if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim()) || !password || !code) {
            return res.status(400).json({ error: 'Valid email, password, and verification code are required.' });
        }
        if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
            return res.status(400).json({ error: 'Password must be between 6 and 128 characters long.' });
        }
        if (budgetMax !== undefined && budgetMax !== null && (!Number.isFinite(Number(budgetMax)) || Number(budgetMax) < 0)) {
            return res.status(400).json({ error: 'Budget must be a valid non-negative number.' });
        }
        const trimmedEmail = email.trim().toLowerCase();
        // Verify OTP first
        const otpRecord = await prisma.otpVerification.findFirst({
            where: {
                email: trimmedEmail,
                code: String(code).trim(),
                expiresAt: { gte: new Date() },
            },
        });
        if (!otpRecord) {
            return res.status(400).json({ error: 'Invalid or expired verification code.' });
        }
        const existingUser = await prisma.user.findUnique({
            where: { email: trimmedEmail },
        });
        if (existingUser) {
            return res.status(400).json({ error: 'An account with this email already exists. Please sign in.' });
        }
        // Hash password using bcrypt (cost 12)
        const hashedPassword = await bcrypt.hash(password, 12);
        const assignedRole = role === 'MERCHANT' ? 'MERCHANT' : 'BUYER';
        const cleanName = typeof name === 'string' && name.trim() ? name.trim().slice(0, 100) : trimmedEmail.split('@')[0];
        const cleanStoreName = typeof storeName === 'string' && storeName.trim() ? storeName.trim().slice(0, 120) : `${cleanName} Academy`;
        const user = await prisma.user.create({
            data: {
                email: trimmedEmail,
                name: cleanName,
                password: hashedPassword,
                role: assignedRole,
                merchantProfile: assignedRole === 'MERCHANT'
                    ? { create: { storeName: cleanStoreName } }
                    : undefined,
                buyerProfile: assignedRole === 'BUYER'
                    ? { create: { budgetMax: budgetMax ? Number(budgetMax) : null } }
                    : undefined,
            },
            include: { merchantProfile: true, buyerProfile: true },
        });
        // Cleanup used OTP
        await prisma.otpVerification.deleteMany({
            where: { email: trimmedEmail },
        });
        const token = generateToken({
            id: user.id,
            email: user.email,
            role: user.role,
            merchantProfileId: user.merchantProfile?.id,
            buyerProfileId: user.buyerProfile?.id,
        });
        return res.json({
            success: true,
            token,
            user: sanitizeUser(user),
        });
    }
    catch (err) {
        return handleServerError(res, 'authAction', err);
    }
}
/**
 * Step 5: Sign in with email and password verification.
 */
export async function login(req, res) {
    try {
        const { email, password } = req.body;
        if (!email || typeof email !== 'string' || !password || typeof password !== 'string') {
            return res.status(400).json({ error: 'Email and password are required.' });
        }
        const trimmedEmail = email.trim().toLowerCase();
        const user = await prisma.user.findUnique({
            where: { email: trimmedEmail },
            include: { merchantProfile: true, buyerProfile: true },
        });
        if (!user || !user.password) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }
        const match = await bcrypt.compare(password, user.password);
        if (!match) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }
        const token = generateToken({
            id: user.id,
            email: user.email,
            role: user.role,
            merchantProfileId: user.merchantProfile?.id,
            buyerProfileId: user.buyerProfile?.id,
        });
        return res.json({
            success: true,
            token,
            user: sanitizeUser(user),
        });
    }
    catch (err) {
        return handleServerError(res, 'authAction', err);
    }
}
/**
 * Legacy quick-auth fallback (retained for backward compatibility).
 */
export async function registerOrLogin(req, res) {
    return login(req, res);
}
export async function getCurrentUser(req, res) {
    try {
        const user = await prisma.user.findUnique({
            where: { id: req.user.id },
            include: { merchantProfile: true, buyerProfile: true },
        });
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        return res.json({ user: sanitizeUser(user) });
    }
    catch (err) {
        return handleServerError(res, 'getCurrentUser', err);
    }
}
export async function switchRole(req, res) {
    try {
        const userId = req.user.id;
        const { targetRole } = req.body;
        const newRole = targetRole === 'MERCHANT' ? 'MERCHANT' : 'BUYER';
        let user = await prisma.user.findUnique({
            where: { id: userId },
            include: { merchantProfile: true, buyerProfile: true },
        });
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        if (newRole === 'MERCHANT' && !user.merchantProfile) {
            const storeName = user.name || user.email.split('@')[0] + "'s Studio";
            await prisma.merchantProfile.create({
                data: {
                    userId: user.id,
                    storeName,
                    bio: 'Creator of digital courses, books, and tools',
                },
            });
            user = await prisma.user.update({
                where: { id: user.id },
                data: { role: 'MERCHANT' },
                include: { merchantProfile: true, buyerProfile: true },
            });
        }
        else {
            user = await prisma.user.update({
                where: { id: user.id },
                data: { role: newRole },
                include: { merchantProfile: true, buyerProfile: true },
            });
        }
        const token = generateToken({
            id: user.id,
            email: user.email,
            role: user.role,
            merchantProfileId: user.merchantProfile?.id,
            buyerProfileId: user.buyerProfile?.id,
        });
        return res.json({
            success: true,
            message: `Switched to ${newRole} mode.`,
            token,
            user: sanitizeUser(user),
        });
    }
    catch (err) {
        return handleServerError(res, 'authAction', err);
    }
}
