import { Router } from 'express';
import {
  checkEmail,
  sendOtp,
  verifyOtp,
  signup,
  login,
  registerOrLogin,
  getCurrentUser,
  switchRole,
} from '../controllers/auth.controller.js';
import {
  getMarketplaceProducts,
  getProductDetails,
  getMerchantInventory,
  getMerchantProductById,
  createMerchantProductDirect,
  updateMerchantProduct,
  deleteMerchantProduct,
} from '../controllers/marketplace.controller.js';
import { chatWithMerchantAgent, chatWithBuyerAgent } from '../controllers/agent.controller.js';
import {
  checkoutProduct,
  verifyPayment,
  cancelOrderPayment,
  getBuyerLibrary,
} from '../controllers/order.controller.js';
import {
  executeNegotiationSession,
  getCreatorNegotiationPolicy,
  updateCreatorNegotiationPolicy,
  getBuyerNegotiationStrategy,
  updateBuyerNegotiationStrategy,
} from '../controllers/negotiation.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';
import { createRateLimiter } from '../middlewares/rateLimit.middleware.js';

const router = Router();

// Rate limiters
const authStrictLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 25,
  message: 'Too many authentication attempts. Please wait 15 minutes and try again.',
});

const aiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 30,
  message: 'Too many AI/negotiation requests. Please slow down.',
});

// ================= AUTH =================
router.post('/auth/check-email', authStrictLimiter, checkEmail);
router.post('/auth/send-otp', authStrictLimiter, sendOtp);
router.post('/auth/verify-otp', authStrictLimiter, verifyOtp);
router.post('/auth/signup', authStrictLimiter, signup);
router.post('/auth/login', authStrictLimiter, login);
router.post('/auth/register-or-login', authStrictLimiter, registerOrLogin);
router.get('/auth/me', requireAuth, getCurrentUser);
router.post('/auth/switch-role', requireAuth, switchRole);

// ================= PUBLIC MARKETPLACE (Multi-Merchant) =================
router.get('/marketplace/products', getMarketplaceProducts);
router.get('/marketplace/products/:id', getProductDetails);

// ================= MERCHANT INVENTORY (Own Products & Drafts CRUD) =================
router.get('/merchant/products', requireAuth, requireRole('MERCHANT'), getMerchantInventory);
router.post('/merchant/products', requireAuth, requireRole('MERCHANT'), createMerchantProductDirect);
router.get('/merchant/products/:id', requireAuth, requireRole('MERCHANT'), getMerchantProductById);
router.put('/merchant/products/:id', requireAuth, requireRole('MERCHANT'), updateMerchantProduct);
router.delete('/merchant/products/:id', requireAuth, requireRole('MERCHANT'), deleteMerchantProduct);

// ================= ISOLATED AGENT CHAT ENDPOINTS =================
// 1. Merchant Agent: Course/Ebook Creation, Outlining, Discount rules
router.post('/agent/merchant/chat', requireAuth, requireRole('MERCHANT'), aiRateLimiter, chatWithMerchantAgent);

// 2. Buyer Agent: Discovery across merchants, budget constraints, checkout
router.post('/agent/buyer/chat', requireAuth, requireRole('BUYER'), aiRateLimiter, chatWithBuyerAgent);

// ================= BILATERAL AI NEGOTIATION PROTOCOL =================
// 1. Dispatch Buyer Agent to negotiate with Creator Agent for a product
router.post('/negotiation/session', requireAuth, requireRole('BUYER'), aiRateLimiter, executeNegotiationSession);

// 2. Creator sets/gets confidential pricing cap & concession strategy
router.get('/merchant/negotiation-policy', requireAuth, requireRole('MERCHANT'), getCreatorNegotiationPolicy);
router.put('/merchant/negotiation-policy', requireAuth, requireRole('MERCHANT'), updateCreatorNegotiationPolicy);

// 3. Buyer sets/gets negotiation strategy & savings target
router.get('/buyer/negotiation-strategy', requireAuth, requireRole('BUYER'), getBuyerNegotiationStrategy);
router.put('/buyer/negotiation-strategy', requireAuth, requireRole('BUYER'), updateBuyerNegotiationStrategy);

// ================= TRANSACTIONS & RAZORPAY =================
router.post('/orders/checkout', requireAuth, requireRole('BUYER'), checkoutProduct);
router.post('/orders/verify', requireAuth, requireRole('BUYER'), verifyPayment);
router.post('/orders/cancel', requireAuth, requireRole('BUYER'), cancelOrderPayment);
router.get('/library', requireAuth, requireRole('BUYER'), getBuyerLibrary);

export default router;
