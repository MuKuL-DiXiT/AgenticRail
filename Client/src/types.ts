export type Role = 'MERCHANT' | 'BUYER' | 'ADMIN';
export type ProductType = 'EBOOK' | 'COURSE' | 'TOOL' | 'OTHER';

export interface User {
  id: string;
  email: string;
  name: string | null;
  role: Role;
  merchantProfile?: {
    id: string;
    storeName: string;
    bio?: string | null;
  } | null;
  buyerProfile?: {
    id: string;
    budgetMax?: number | null;
    dailySpendingLimit?: number | null;
    targetDiscountPercent?: number | null;
    negotiationStrategy?: string;
  } | null;
}

export interface Product {
  id: string;
  title: string;
  description: string;
  type: ProductType;
  category: string;
  originalPrice: number;
  discountPercentage: number;
  discountAmount: number;
  finalPrice: number;
  appliedDiscountTitle?: string;
  isNegotiable?: boolean;
  maxDiscountCap?: number | null;
  minFloorPrice?: number | null;
  merchant?: {
    id: string;
    storeName: string;
    bio?: string | null;
  };
  content?: string | null;
  isPublished?: boolean;
  salesCount?: number;
  hasContent?: boolean;
  createdAt?: string;
}

export interface NegotiationTurn {
  round: number;
  speaker: 'BUYER_AGENT' | 'CREATOR_AGENT';
  action: 'OFFER' | 'COUNTER' | 'AGREE' | 'STALEMATE';
  price: number;
  message: string;
  timestamp: string;
}

export interface NegotiationSessionResult {
  sessionId: string;
  productId: string;
  productTitle: string;
  basePrice: number;
  status: 'IN_PROGRESS' | 'AGREED' | 'STALEMATE' | 'EXPIRED';
  finalAgreedPrice: number | null;
  discountPercentage: number | null;
  agreementToken: string | null;
  roundsCount: number;
  transcript: NegotiationTurn[];
  expiresAt: string | null;
}

export interface CreatorNegotiationPolicy {
  id: string;
  storeName: string;
  maxDiscountCap: number | null;
  negotiationStrategy: string;
  negotiationRules?: any;
}

export interface BuyerStrategy {
  id: string;
  budgetMax: number | null;
  dailySpendingLimit: number | null;
  targetDiscountPercent: number;
  negotiationStrategy: 'AGGRESSIVE' | 'BALANCED' | 'PRAGMATIC';
  spentToday?: number;
}

export interface BuyerNegotiationHistoryItem {
  id: string;
  productId: string;
  productTitle: string;
  productCategory: string;
  productType: string;
  status: 'IN_PROGRESS' | 'AGREED' | 'STALEMATE' | 'EXPIRED';
  initialPrice: number;
  agreedPrice: number | null;
  discountPercentage: number | null;
  savings: number;
  roundsCount: number;
  agreementToken: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface TodayPurchasedItem {
  orderId: string;
  productId: string;
  title: string;
  type: ProductType;
  category: string;
  originalPrice: number;
  finalPrice: number;
  discountSaved: number;
  purchasedAt: string;
  paymentId?: string | null;
}

export interface LibraryItem {
  accessId: string;
  productId: string;
  title: string;
  type: ProductType;
  category: string;
  merchantName: string;
  grantedAt: string;
  content: string | null;
  metadata?: any;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant' | 'tool';
  content: string;
  toolCalls?: any[];
  timestamp?: string;
}

// Video Course, Playlist, Quizzes & Certification
export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctOptionIndex?: number;
  explanation?: string;
}

export interface CourseQuiz {
  id: string;
  productId: string;
  lessonId?: string | null;
  title: string;
  description?: string | null;
  passingScorePercent: number;
  orderIndex: number;
  questionsCount?: number;
  questions: QuizQuestion[];
  passed?: boolean;
  bestScore?: number | null;
  attemptsCount?: number;
}

export interface VideoWatchProgress {
  lessonId: string;
  lastWatchedPosition: number;
  maxWatchedPosition: number;
  duration: number;
  watchPercent: number;
  isCompleted: boolean;
  completedAt?: string | null;
}

export interface CourseLesson {
  id: string;
  productId: string;
  title: string;
  description?: string | null;
  videoUrl: string;
  duration: number;
  orderIndex: number;
  sizeBytes?: number | null;
  createdAt?: string;
  quizzes?: CourseQuiz[];
  progress?: VideoWatchProgress;
}

export interface CourseCertificate {
  id: string;
  buyerId: string;
  productId: string;
  certificateNumber: string;
  verificationHash: string;
  studentName: string;
  courseTitle: string;
  creatorName: string;
  issuedAt: string;
}

export interface CoursePlayerStats {
  totalVideos: number;
  completedVideos: number;
  totalQuizzes: number;
  passedQuizzes: number;
  overallWatchPercent: number;
  allVideosCompleted: boolean;
  allQuizzesPassed: boolean;
  isEligibleForCertificate: boolean;
}

export interface StudentCoursePlayerPayload {
  hasAccess: boolean;
  course: {
    id: string;
    title: string;
    description: string;
    category: string;
    creatorName: string;
    grantedAt: string;
  };
  lessons: CourseLesson[];
  finalQuizzes: CourseQuiz[];
  watchProgress: VideoWatchProgress[];
  quizSubmissions: any[];
  stats: CoursePlayerStats;
  certificate: CourseCertificate | null;
}

export type StudentCoursePlayerState = StudentCoursePlayerPayload;

export interface QuizQuestionResult {
  id: string;
  question: string;
  selectedOptionIndex: number;
  correctOptionIndex: number;
  isCorrect: boolean;
  explanation?: string | null;
}
