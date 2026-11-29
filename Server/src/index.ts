import express, { Request, Response } from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import apiRouter from './routes/api.routes.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 8000;

app.use(cors());
app.use(express.json());

// Serve uploaded videos & files statically
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Health Check
app.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'BotBot Virtual Goods AI Marketplace',
    timestamp: new Date().toISOString(),
  });
});

// Main API Router
app.use('/api', apiRouter);

app.listen(PORT, () => {
  console.log(`[BotBot Runtime] Server running on http://localhost:${PORT}`);
});

export default app;
