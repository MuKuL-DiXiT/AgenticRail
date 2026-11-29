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
import {
  videoUploadMiddleware,
  uploadCourseVideos,
  getCourseCurriculum,
  createCourseLesson,
  updateCourseLesson,
  deleteCourseLesson,
  reorderCourseLessons,
  createCourseQuiz,
  updateCourseQuiz,
  deleteCourseQuiz,
  getStudentCoursePlayer,
  updateVideoProgress,
  submitQuiz,
  issueCertificate,
  getPublicCertificate,
  streamCourseVideo,
} from '../controllers/course.controller.js';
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
router.post('/agent/merchant/chat', requireAuth, requireRole('MERCHANT'), chatWithMerchantAgent);

// 2. Buyer Agent: Discovery across merchants, budget constraints, checkout
router.post('/agent/buyer/chat', requireAuth, requireRole('BUYER'), chatWithBuyerAgent);

// ================= BILATERAL AI NEGOTIATION PROTOCOL =================
// 1. Dispatch Buyer Agent to negotiate with Creator Agent for a product
router.post('/negotiation/session', requireAuth, requireRole('BUYER'), executeNegotiationSession);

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

// ================= VIDEO COURSES & CURRICULUM (CREATOR STUDIO) =================
// 1. Upload video lessons (single/bulk, 100MB limit per video)
router.post(
  '/merchant/courses/:productId/lessons/upload',
  requireAuth,
  requireRole('MERCHANT'),
  videoUploadMiddleware.array('videos', 10),
  uploadCourseVideos
);
// 2. Playlist & Lessons Management
router.get('/merchant/courses/:productId/curriculum', requireAuth, requireRole('MERCHANT'), getCourseCurriculum);
router.post('/merchant/courses/:productId/lessons', requireAuth, requireRole('MERCHANT'), createCourseLesson);
router.put('/merchant/courses/:productId/lessons/reorder', requireAuth, requireRole('MERCHANT'), reorderCourseLessons);
router.put('/merchant/courses/:productId/lessons/:lessonId', requireAuth, requireRole('MERCHANT'), updateCourseLesson);
router.delete('/merchant/courses/:productId/lessons/:lessonId', requireAuth, requireRole('MERCHANT'), deleteCourseLesson);

// 3. Tests & Quizzes Management
router.post('/merchant/courses/:productId/quizzes', requireAuth, requireRole('MERCHANT'), createCourseQuiz);
router.put('/merchant/courses/:productId/quizzes/:quizId', requireAuth, requireRole('MERCHANT'), updateCourseQuiz);
router.delete('/merchant/courses/:productId/quizzes/:quizId', requireAuth, requireRole('MERCHANT'), deleteCourseQuiz);

// ================= STUDENT LEARNING PORTAL & VIDEO PLAYER (GATED ACCESS) =================
// 1. Learning portal data: videos, quizzes, watch progress, certificate
router.get('/courses/:productId/learn', requireAuth, requireRole('BUYER'), getStudentCoursePlayer);
// 2. Real-time watch position tracking (completes only at >=90%)
router.post('/courses/:productId/progress', requireAuth, requireRole('BUYER'), updateVideoProgress);
// 3. Quiz submission and grading
router.post('/courses/:productId/quizzes/:quizId/submit', requireAuth, requireRole('BUYER'), submitQuiz);
// 4. Official Course Certificate issuance (requires 100% of videos at >=90% + all quizzes passed)
router.post('/courses/:productId/certificate/issue', requireAuth, requireRole('BUYER'), issueCertificate);

// ================= PUBLIC UTILITIES =================
// 1. Public certificate verification
router.get('/certificates/:certificateNumber', getPublicCertificate);
// 2. Video streaming with HTTP 206 Partial Content
router.get('/courses/videos/stream/:filename', streamCourseVideo);

export default router;
