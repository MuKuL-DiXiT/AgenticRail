import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma.js';
const IS_PRODUCTION = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
function getJwtSecret() {
    const secret = process.env.JWT_SECRET;
    if (secret && secret.length >= 16) {
        return secret;
    }
    if (IS_PRODUCTION) {
        throw new Error('FATAL: JWT_SECRET environment variable must be configured in production (at least 16 chars).');
    }
    return 'agentic-rail-dev-only-secret-change-before-prod';
}
export function generateToken(user) {
    return jwt.sign(user, getJwtSecret(), { expiresIn: '7d' });
}
export async function requireAuth(req, res, next) {
    try {
        const authHeader = req.headers.authorization;
        const token = authHeader && authHeader.startsWith('Bearer ')
            ? authHeader.slice(7).trim()
            : undefined;
        if (!token) {
            return res.status(401).json({ error: 'Authentication required' });
        }
        const decoded = jwt.verify(token, getJwtSecret());
        // Always verify user still exists in DB and sync current role & profile IDs
        const dbUser = await prisma.user.findUnique({
            where: { id: decoded.id },
            include: { merchantProfile: true, buyerProfile: true },
        });
        if (!dbUser) {
            return res.status(401).json({ error: 'Account no longer exists' });
        }
        req.user = {
            id: dbUser.id,
            email: dbUser.email,
            role: dbUser.role,
            merchantProfileId: dbUser.merchantProfile?.id,
            buyerProfileId: dbUser.buyerProfile?.id,
        };
        next();
    }
    catch (error) {
        return res.status(401).json({ error: 'Invalid or expired authentication token' });
    }
}
export function requireRole(allowedRole) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ error: 'Authentication required' });
        }
        if (req.user.role !== allowedRole && req.user.role !== 'ADMIN') {
            return res.status(403).json({
                error: `Access denied. Requires ${allowedRole} role. Current role: ${req.user.role}`,
            });
        }
        next();
    };
}
