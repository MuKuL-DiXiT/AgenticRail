import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth.middleware.js';
import { processAgentChat } from '../services/agent/agent.service.js';

export async function chatWithMerchantAgent(req: AuthenticatedRequest, res: Response) {
  try {
    const { message, conversationId } = req.body;
    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const result = await processAgentChat({
      user: req.user!,
      conversationId,
      message,
    });

    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}

export async function chatWithBuyerAgent(req: AuthenticatedRequest, res: Response) {
  try {
    const { message, conversationId } = req.body;
    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const result = await processAgentChat({
      user: req.user!,
      conversationId,
      message,
    });

    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}
