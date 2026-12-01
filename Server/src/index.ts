import express, { Request, Response, NextFunction } from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import apiRouter from './routes/api.routes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 8000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Security response headers
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

// Explicit CORS configuration (same-origin + Vercel + local dev)
const allowedOrigins = new Set(
  [
    process.env.CLIENT_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
    'http://localhost:3000',
    'http://localhost:5173',
  ].filter(Boolean) as string[]
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || !IS_PRODUCTION || allowedOrigins.has(origin) || origin.endsWith('.vercel.app')) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '2mb' }));

// Health Check (exposes safe non-secret config status for deployment diagnostics)
app.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'Agentic Rail Virtual Goods AI Marketplace',
    runtime: process.env.VERCEL === '1' ? 'vercel-serverless' : 'node-server',
    databaseConfigured: Boolean(process.env.DATABASE_URL),
    jwtConfigured: Boolean(process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16),
    timestamp: new Date().toISOString(),
  });
});

// Main API Router
app.use('/api', apiRouter);

// Global error handler (sanitized in production)
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  const status = err.status || 500;
  if (!IS_PRODUCTION) {
    console.error('[Server Error]', err);
  }
  return res.status(status).json({
    error: IS_PRODUCTION && status >= 500 ? 'Internal server error' : err.message || 'Request failed',
  });
});

if (process.env.VERCEL !== '1') {
  app.listen(PORT, () => {
    console.log(`[Agentic Rail Runtime] Server running on http://localhost:${PORT}`);
  });
}

export default app;
