import {
  User,
  Product,
  LibraryItem,
  NegotiationSessionResult,
  CreatorNegotiationPolicy,
  BuyerStrategy,
  BuyerNegotiationHistoryItem,
  TodayPurchasedItem,
  StudentCoursePlayerPayload,
  CourseLesson,
  CourseQuiz,
  CourseCertificate,
  QuizQuestion,
  VideoWatchProgress,
} from '../types';

const API_BASE = '/api';

function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem('botbot_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export const api = {
  // Conversational Onboarding & Auth Methods
  async checkEmail(email: string): Promise<{ exists: boolean; user?: { name: string | null; role: string } | null }> {
    const res = await fetch(`${API_BASE}/auth/check-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to check email.');
    }
    return res.json();
  },

  async sendOtp(email: string): Promise<{ success: boolean; message: string; devCode?: string }> {
    const res = await fetch(`${API_BASE}/auth/send-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to send verification code.');
    }
    return res.json();
  },

  async verifyOtp(email: string, code: string): Promise<{ valid: boolean; message?: string }> {
    const res = await fetch(`${API_BASE}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Verification code failed.');
    }
    return res.json();
  },

  async signup(data: {
    email: string;
    password: string;
    code: string;
    role: 'MERCHANT' | 'BUYER';
    name?: string;
    storeName?: string;
    budgetMax?: number;
  }): Promise<{ user: User; token: string }> {
    const res = await fetch(`${API_BASE}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Signup failed.');
    }
    return res.json();
  },

  async login(data: {
    email: string;
    password: string;
  }): Promise<{ user: User; token: string }> {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Login failed.');
    }
    return res.json();
  },

  async getMe(): Promise<{ user: User }> {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Unauthorized');
    return res.json();
  },

  async switchRole(targetRole: 'MERCHANT' | 'BUYER'): Promise<{ success: boolean; token: string; user: User }> {
    const res = await fetch(`${API_BASE}/auth/switch-role`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ targetRole }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to switch role.');
    }
    return res.json();
  },

  // Marketplace
  async getMarketplaceProducts(params?: {
    category?: string;
    type?: string;
    query?: string;
    maxPrice?: number;
  }): Promise<{ count: number; products: Product[] }> {
    const query = new URLSearchParams();
    if (params?.category) query.append('category', params.category);
    if (params?.type) query.append('type', params.type);
    if (params?.query) query.append('query', params.query);
    if (params?.maxPrice) query.append('maxPrice', String(params.maxPrice));

    const res = await fetch(`${API_BASE}/marketplace/products?${query.toString()}`);
    if (!res.ok) throw new Error('Failed to fetch products');
    return res.json();
  },

  async getProductDetails(id: string): Promise<{ product: Product }> {
    const res = await fetch(`${API_BASE}/marketplace/products/${id}`);
    if (!res.ok) throw new Error('Failed to load product details');
    return res.json();
  },

  // Merchant Inventory & Product Management (Own products, drafts, content, CRUD)
  async getMerchantProducts(): Promise<{ count: number; products: Product[] }> {
    const res = await fetch(`${API_BASE}/merchant/products`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Failed to fetch merchant inventory');
    return res.json();
  },

  async createMerchantProduct(data: {
    title: string;
    description?: string;
    basePrice?: number;
    category?: string;
    type?: 'EBOOK' | 'COURSE' | 'TOOL' | 'OTHER';
    content?: string;
    isPublished?: boolean;
  }): Promise<{ success: boolean; message: string; product: Product }> {
    const res = await fetch(`${API_BASE}/merchant/products`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to create product');
    }
    return res.json();
  },

  async getMerchantProductById(id: string): Promise<{ product: Product }> {
    const res = await fetch(`${API_BASE}/merchant/products/${id}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to fetch product details');
    }
    return res.json();
  },

  async updateMerchantProduct(
    id: string,
    data: {
      title?: string;
      description?: string;
      basePrice?: number;
      category?: string;
      type?: 'EBOOK' | 'COURSE' | 'TOOL' | 'OTHER';
      content?: string;
      isPublished?: boolean;
    }
  ): Promise<{ success: boolean; message: string; product: Product }> {
    const res = await fetch(`${API_BASE}/merchant/products/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to update product');
    }
    return res.json();
  },

  async deleteMerchantProduct(id: string): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${API_BASE}/merchant/products/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to delete product');
    }
    return res.json();
  },

  // Agent Chat (Isolated per role)
  async chatWithMerchantAgent(data: {
    message: string;
    conversationId?: string;
  }): Promise<{ conversationId: string; reply: string; toolResults?: any[] }> {
    const res = await fetch(`${API_BASE}/agent/merchant/chat`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Merchant agent request failed');
    }
    return res.json();
  },

  async chatWithBuyerAgent(data: {
    message: string;
    conversationId?: string;
  }): Promise<{ conversationId: string; reply: string; toolResults?: any[] }> {
    const res = await fetch(`${API_BASE}/agent/buyer/chat`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Buyer agent request failed');
    }
    return res.json();
  },

  // Bilateral AI Negotiation
  async runNegotiation(data: {
    productId: string;
    targetDiscountPercent?: number;
    maxBudget?: number;
  }): Promise<NegotiationSessionResult> {
    const res = await fetch(`${API_BASE}/negotiation/session`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Negotiation failed');
    }
    return res.json();
  },

  async getCreatorNegotiationPolicy(): Promise<{
    policy: CreatorNegotiationPolicy;
    recentSessions: any[];
  }> {
    const res = await fetch(`${API_BASE}/merchant/negotiation-policy`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Failed to fetch negotiation policy');
    return res.json();
  },

  async updateCreatorNegotiationPolicy(data: {
    maxDiscountCap?: number;
    negotiationStrategy?: 'FIRM' | 'BALANCED' | 'GENEROUS';
    negotiationRules?: any;
  }): Promise<{ success: boolean; message: string; policy: CreatorNegotiationPolicy }> {
    const res = await fetch(`${API_BASE}/merchant/negotiation-policy`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to update negotiation policy');
    }
    return res.json();
  },

  async getBuyerNegotiationStrategy(): Promise<{
    strategy: BuyerStrategy;
    todayPurchases: TodayPurchasedItem[];
    user: { name: string | null; email: string; role: string; createdAt: string };
    recentSessions: BuyerNegotiationHistoryItem[];
  }> {
    const res = await fetch(`${API_BASE}/buyer/negotiation-strategy`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to fetch buyer profile and negotiation strategy');
    }
    return res.json();
  },

  async updateBuyerNegotiationStrategy(data: {
    budgetMax?: number | null;
    dailySpendingLimit?: number | null;
    targetDiscountPercent?: number;
    negotiationStrategy?: 'AGGRESSIVE' | 'BALANCED' | 'PRAGMATIC';
  }): Promise<{ success: boolean; message: string; strategy: BuyerStrategy }> {
    const res = await fetch(`${API_BASE}/buyer/negotiation-strategy`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to update buyer strategy');
    }
    return res.json();
  },

  // Checkout & Transactions
  async checkout(productId: string, agreementToken?: string): Promise<{
    canProceed: boolean;
    orderId?: string;
    razorpayOrderId?: string;
    razorpayKeyId?: string;
    amount: number;
    currency: string;
    budgetExceeded: boolean;
    buyerBudget?: number | null;
    isNegotiated?: boolean;
    message: string;
  }> {
    const res = await fetch(`${API_BASE}/orders/checkout`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ productId, agreementToken }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Checkout validation failed');
    }
    return res.json();
  },

  async verifyPayment(data: {
    orderId: string;
    razorpayPaymentId: string;
    razorpaySignature?: string;
  }): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${API_BASE}/orders/verify`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Payment verification failed');
    }
    return res.json();
  },

  async cancelPayment(data: {
    orderId: string;
    reason?: string;
  }): Promise<{ success: boolean; rolledBack: boolean; message: string }> {
    const res = await fetch(`${API_BASE}/orders/cancel`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Payment cancellation rollback failed');
    }
    return res.json();
  },

  // Buyer Library
  async getLibrary(): Promise<{ count: number; library: LibraryItem[] }> {
    const res = await fetch(`${API_BASE}/library`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Failed to load library');
    return res.json();
  },

  // Video Courses & Playlist (Creator)
  async uploadCourseVideos(productId: string, formData: FormData): Promise<{ success: boolean; message: string; lessons: CourseLesson[] }> {
    const token = localStorage.getItem('botbot_token');
    const res = await fetch(`${API_BASE}/merchant/courses/${productId}/lessons/upload`, {
      method: 'POST',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Video upload failed');
    }
    return res.json();
  },

  async getCourseCurriculum(productId: string): Promise<{ success: boolean; isR2Configured?: boolean; lessons: CourseLesson[]; quizzes: CourseQuiz[] }> {
    const res = await fetch(`${API_BASE}/merchant/courses/${productId}/curriculum`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Failed to load course curriculum');
    return res.json();
  },

  async createCourseLesson(productId: string, data: { title: string; description?: string; videoUrl: string; duration?: number }): Promise<{ success: boolean; lesson: CourseLesson }> {
    const res = await fetch(`${API_BASE}/merchant/courses/${productId}/lessons`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to add lesson');
    }
    return res.json();
  },

  async updateCourseLesson(productId: string, lessonId: string, data: Partial<CourseLesson>): Promise<{ success: boolean; lesson: CourseLesson }> {
    const res = await fetch(`${API_BASE}/merchant/courses/${productId}/lessons/${lessonId}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to update lesson');
    }
    return res.json();
  },

  async deleteCourseLesson(productId: string, lessonId: string): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${API_BASE}/merchant/courses/${productId}/lessons/${lessonId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to delete lesson');
    }
    return res.json();
  },

  async reorderCourseLessons(productId: string, lessonIds: string[]): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${API_BASE}/merchant/courses/${productId}/lessons/reorder`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify({ lessonIds }),
    });
    if (!res.ok) throw new Error('Failed to reorder playlist');
    return res.json();
  },

  async createCourseQuiz(productId: string, data: { title: string; description?: string; lessonId?: string | null; passingScorePercent?: number; questions: QuizQuestion[] }): Promise<{ success: boolean; quiz: CourseQuiz }> {
    const res = await fetch(`${API_BASE}/merchant/courses/${productId}/quizzes`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to create quiz');
    }
    return res.json();
  },

  async updateCourseQuiz(productId: string, quizId: string, data: any): Promise<{ success: boolean; quiz: CourseQuiz }> {
    const res = await fetch(`${API_BASE}/merchant/courses/${productId}/quizzes/${quizId}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to update quiz');
    }
    return res.json();
  },

  async deleteCourseQuiz(productId: string, quizId: string): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${API_BASE}/merchant/courses/${productId}/quizzes/${quizId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Failed to delete quiz');
    return res.json();
  },

  // Student Learning Player & Certification (Gated by UserAccess)
  async getStudentCoursePlayer(productId: string): Promise<StudentCoursePlayerPayload> {
    const res = await fetch(`${API_BASE}/courses/${productId}/learn`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to load course player');
    }
    return res.json();
  },

  async updateVideoProgress(productId: string, data: { lessonId: string; position: number; duration: number }): Promise<{ success: boolean; progress: VideoWatchProgress; isCompletedNow?: boolean; completedVideos: number; totalVideos: number; overallProgressPercent: number }> {
    const res = await fetch(`${API_BASE}/courses/${productId}/progress`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to record watch progress');
    }
    return res.json();
  },

  async submitQuiz(productId: string, quizId: string, answers: Record<string, number>): Promise<{ success: boolean; scorePercent: number; passed: boolean; passingScorePercent: number; correctCount: number; totalQuestions: number; questionResults: any[]; message: string }> {
    const res = await fetch(`${API_BASE}/courses/${productId}/quizzes/${quizId}/submit`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ answers }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Quiz submission failed');
    }
    return res.json();
  },

  async issueCertificate(productId: string): Promise<{ success: boolean; message: string; certificate: CourseCertificate }> {
    const res = await fetch(`${API_BASE}/courses/${productId}/certificate/issue`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to issue certificate');
    }
    return res.json();
  },

  async verifyCertificatePublic(certificateNumber: string): Promise<{ valid: boolean; certificate: any }> {
    const res = await fetch(`${API_BASE}/certificates/${certificateNumber}`);
    if (!res.ok) throw new Error('Certificate not found or invalid');
    return res.json();
  },
};
