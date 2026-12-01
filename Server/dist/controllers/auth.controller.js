import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';
import { generateToken } from '../middlewares/auth.middleware.js';
import { sendOtpEmail } from '../services/email.service.js';
/**
 * Step 1: Check whether an email is already registered.
 */
export async function checkEmail(req, res) {
    try {
        const { email } = req.body;
        if (!email || typeof email !== 'string') {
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
        return res.status(500).json({ error: err.message });
    }
}
/**
 * Step 2: Generate and dispatch a 6-digit OTP code for signups.
 */
export async function sendOtp(req, res) {
    try {
        const { email } = req.body;
        if (!email) {
            return res.status(400).json({ error: 'Email is required.' });
        }
        const trimmed = email.trim().toLowerCase();
        // Generate random 6-digit code
        const code = Math.floor(100000 + Math.random() * 900000).toString();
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
        console.log(`\n🔑 [AUTH AGENT OTP DISPATCH] Verification code for ${trimmed}: ${code}\n`);
        // Dispatch real email via SMTP
        await sendOtpEmail(trimmed, code);
        return res.json({
            success: true,
            message: `A 6-digit verification code has been dispatched.`,
            // Expose in response for interactive onboarding agent demo
            devCode: code,
        });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
}
/**
 * Step 3: Verify the 6-digit OTP.
 */
export async function verifyOtp(req, res) {
    try {
        const { email, code } = req.body;
        if (!email || !code) {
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
        return res.status(500).json({ error: err.message });
    }
}
/**
 * Step 4: Register a new user with bcrypt-hashed password and role profile.
 */
export async function signup(req, res) {
    try {
        const { email, password, code, role, name, storeName, budgetMax } = req.body;
        if (!email || !password || !code) {
            return res.status(400).json({ error: 'Email, password, and verification code are required.' });
        }
        if (password.length < 6) {
            return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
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
        // Hash password using bcrypt
        const hashedPassword = await bcrypt.hash(password, 10);
        const assignedRole = role === 'MERCHANT' ? 'MERCHANT' : 'BUYER';
        const user = await prisma.user.create({
            data: {
                email: trimmedEmail,
                name: name || trimmedEmail.split('@')[0],
                password: hashedPassword,
                role: assignedRole,
                merchantProfile: assignedRole === 'MERCHANT'
                    ? { create: { storeName: storeName || `${name || 'Creator'} Academy` } }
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
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
                merchantProfile: user.merchantProfile,
                buyerProfile: user.buyerProfile,
            },
        });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
}
/**
 * Step 5: Sign in with email and password verification.
 */
export async function login(req, res) {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required.' });
        }
        const trimmedEmail = email.trim().toLowerCase();
        const user = await prisma.user.findUnique({
            where: { email: trimmedEmail },
            include: { merchantProfile: true, buyerProfile: true },
        });
        if (!user) {
            return res.status(404).json({ error: 'No account found with this email. Please sign up.' });
        }
        // If account was created before password field was added, allow setting it or checking
        if (user.password) {
            const match = await bcrypt.compare(password, user.password);
            if (!match) {
                return res.status(401).json({ error: 'Incorrect password. Access denied.' });
            }
        }
        else {
            // Set password on first modern login
            const hashedPassword = await bcrypt.hash(password, 10);
            await prisma.user.update({
                where: { id: user.id },
                data: { password: hashedPassword },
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
            token,
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
                merchantProfile: user.merchantProfile,
                buyerProfile: user.buyerProfile,
            },
        });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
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
        return res.json({ user });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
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
                    bio: 'Creator of video courses and digital publications',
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
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
                merchantProfile: user.merchantProfile,
                buyerProfile: user.buyerProfile,
            },
        });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
}
