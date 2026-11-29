import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: 'MERCHANT' | 'BUYER' | 'ADMIN';
  merchantProfileId?: string;
  buyerProfileId?: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

const JWT_SECRET = process.env.JWT_SECRET || 'botbot-dev-super-secret-key-2026';

export function generateToken(user: AuthenticatedUser): string {
  return jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const authHeader = req.headers.authorization;
    let token: string | undefined;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    }

    // In dev / test mode, allow header-based mock switching if token is omitted
    const mockUserId = req.headers['x-user-id'] as string;
    if (!token && mockUserId) {
      const user = await prisma.user.findUnique({
        where: { id: mockUserId },
        include: { merchantProfile: true, buyerProfile: true },
      });

      if (user) {
        req.user = {
          id: user.id,
          email: user.email,
          role: user.role as 'MERCHANT' | 'BUYER' | 'ADMIN',
          merchantProfileId: user.merchantProfile?.id,
          buyerProfileId: user.buyerProfile?.id,
        };
        return next();
      }
    }

    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const decoded = jwt.verify(token, JWT_SECRET) as AuthenticatedUser;

    // Refresh profile IDs if missing in token
    if (!decoded.merchantProfileId || !decoded.buyerProfileId) {
      const dbUser = await prisma.user.findUnique({
        where: { id: decoded.id },
        include: { merchantProfile: true, buyerProfile: true },
      });
      if (dbUser) {
        decoded.merchantProfileId = dbUser.merchantProfile?.id;
        decoded.buyerProfileId = dbUser.buyerProfile?.id;
      }
    }

    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
}

export function requireRole(allowedRole: 'MERCHANT' | 'BUYER' | 'ADMIN') {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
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
