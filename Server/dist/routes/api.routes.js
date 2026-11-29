import { Router } from 'express';
import { checkEmail, sendOtp, verifyOtp, signup, login, registerOrLogin, getCurrentUser, } from '../controllers/auth.controller.js';
import { getMarketplaceProducts, getProductDetails } from '../controllers/marketplace.controller.js';
import { chatWithMerchantAgent, chatWithBuyerAgent } from '../controllers/agent.controller.js';
import { checkoutProduct, verifyPayment, getBuyerLibrary } from '../controllers/order.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';
const router = Router();
// ================= AUTH =================
router.post('/auth/check-email', checkEmail);
router.post('/auth/send-otp', sendOtp);
router.post('/auth/verify-otp', verifyOtp);
router.post('/auth/signup', signup);
router.post('/auth/login', login);
router.post('/auth/register-or-login', registerOrLogin);
router.get('/auth/me', requireAuth, getCurrentUser);
// ================= PUBLIC MARKETPLACE (Multi-Merchant) =================
router.get('/marketplace/products', getMarketplaceProducts);
router.get('/marketplace/products/:id', getProductDetails);
// ================= ISOLATED AGENT CHAT ENDPOINTS =================
// 1. Merchant Agent: Course/Ebook Creation, Outlining, Discount rules
router.post('/agent/merchant/chat', requireAuth, requireRole('MERCHANT'), chatWithMerchantAgent);
// 2. Buyer Agent: Discovery across merchants, budget constraints, checkout
router.post('/agent/buyer/chat', requireAuth, requireRole('BUYER'), chatWithBuyerAgent);
// ================= TRANSACTIONS & RAZORPAY =================
router.post('/orders/checkout', requireAuth, requireRole('BUYER'), checkoutProduct);
router.post('/orders/verify', requireAuth, requireRole('BUYER'), verifyPayment);
router.get('/library', requireAuth, requireRole('BUYER'), getBuyerLibrary);
export default router;
