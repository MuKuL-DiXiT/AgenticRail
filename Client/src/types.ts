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
