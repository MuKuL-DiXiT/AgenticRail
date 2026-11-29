import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import apiRouter from './routes/api.routes.js';
dotenv.config();
const app = express();
const PORT = process.env.PORT || 8000;
app.use(cors());
app.use(express.json());
// Health Check
app.get('/health', (_req, res) => {
    res.json({
        status: 'ok',
        service: 'BotBot Virtual Goods AI Marketplace',
        timestamp: new Date().toISOString(),
    });
});
// Main API Router
app.use('/api', apiRouter);
app.listen(PORT, () => {
    console.log(`🚀 BotBot Server running on http://localhost:${PORT}`);
});
export default app;
