import { prisma } from '../lib/prisma.js';
import { calculateProductPrice } from './discount.service.js';
import { NegotiationEngine } from './negotiation.service.js';
import Razorpay from 'razorpay';
import crypto from 'crypto';
const isMockMode = process.env.MOCK_MODE === 'true' || !process.env.RAZORPAY_KEY_ID;
const isTestKey = (process.env.RAZORPAY_KEY_ID || '').startsWith('rzp_test_');
let razorpayClient = null;
if (!isMockMode && process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
    razorpayClient = new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET,
    });
}
/**
 * TypeScript deterministic transaction validation layer.
 * Enforces:
 * 1. Product must exist and must be published (isPublished = true).
 * 2. If an agreementToken is provided, locks the price to the verified bilateral negotiation agreement.
 * 3. Enforces buyer budget constraint.
 * 4. Generates a secure Order & Razorpay Order record.
 */
export async function createValidatedOrder(buyerUserId, productId, agreementToken) {
    const buyer = await prisma.buyerProfile.findUnique({
        where: { userId: buyerUserId },
    });
    if (!buyer) {
        throw new Error('Buyer profile not found for this user.');
    }
    const product = await prisma.product.findUnique({
        where: { id: productId },
        include: { merchant: true },
    });
    if (!product) {
        throw new Error('Product not found.');
    }
    if (!product.isPublished) {
        throw new Error('This virtual product is currently a private draft and not available for purchase.');
    }
    // Check if buyer already owns this digital product
    const existingAccess = await prisma.userAccess.findUnique({
        where: {
            buyerId_productId: {
                buyerId: buyer.id,
                productId: product.id,
            },
        },
    });
    if (existingAccess) {
        return {
            canProceed: false,
            amount: 0,
            currency: 'INR',
            budgetExceeded: false,
            message: 'You already own this virtual product! You can access it directly in your library.',
        };
    }
    // Determine final pricing
    let originalPrice = Number(product.basePrice);
    let finalAmount = originalPrice;
    let discountAmount = 0;
    let negotiationSessionId = undefined;
    let isNegotiated = false;
    if (agreementToken) {
        const verifiedSession = await NegotiationEngine.validateAgreementToken(agreementToken, buyerUserId, product.id);
        finalAmount = Number(verifiedSession.finalAgreedPrice);
        discountAmount = Math.max(0, originalPrice - finalAmount);
        negotiationSessionId = verifiedSession.id;
        isNegotiated = true;
    }
    else {
        // Deterministic price calculation fallback (direct purchase without negotiation)
        const pricing = await calculateProductPrice(product.id, product.merchantId);
        finalAmount = pricing.finalPrice;
        discountAmount = pricing.discountAmount;
    }
    const buyerMaxBudget = buyer.budgetMax ? Number(buyer.budgetMax) : null;
    // Enforce buyer's per-item budget constraint
    if (buyerMaxBudget !== null && finalAmount > buyerMaxBudget) {
        return {
            canProceed: false,
            amount: finalAmount,
            currency: 'INR',
            budgetExceeded: true,
            buyerBudget: buyerMaxBudget,
            message: `Transaction blocked: Total price (₹${finalAmount}) exceeds your set budget limit of ₹${buyerMaxBudget}. You can adjust this in your Buyer Profile.`,
        };
    }
    // Enforce buyer's daily spending limit
    const buyerDailyLimit = buyer.dailySpendingLimit ? Number(buyer.dailySpendingLimit) : null;
    if (buyerDailyLimit !== null) {
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);
        const todayOrders = await prisma.order.findMany({
            where: {
                buyerId: buyer.id,
                createdAt: { gte: startOfToday },
                status: 'COMPLETED',
            },
            select: { totalAmount: true },
        });
        const spentToday = todayOrders.reduce((sum, ord) => sum + Number(ord.totalAmount), 0);
        if (spentToday + finalAmount > buyerDailyLimit) {
            return {
                canProceed: false,
                amount: finalAmount,
                currency: 'INR',
                budgetExceeded: true,
                buyerBudget: buyerDailyLimit,
                message: `Transaction blocked: This purchase of ₹${finalAmount} exceeds your daily spending limit of ₹${buyerDailyLimit} (already successfully spent today: ₹${spentToday}). You can adjust your daily limit in your Buyer Profile.`,
            };
        }
    }
    // Create Razorpay Order
    let razorpayOrderId;
    if (isMockMode || !razorpayClient) {
        razorpayOrderId = `order_mock_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    }
    else {
        try {
            const rzpOrder = await razorpayClient.orders.create({
                amount: Math.round(finalAmount * 100), // amount in paise
                currency: 'INR',
                receipt: `rcpt_${buyer.id.substring(0, 8)}_${Date.now()}`,
                notes: {
                    buyerId: buyer.id,
                    productId: product.id,
                    productTitle: product.title,
                    ...(negotiationSessionId ? { negotiationSessionId } : {}),
                },
            });
            razorpayOrderId = rzpOrder.id;
        }
        catch (rzpErr) {
            console.warn('Razorpay order creation error, falling back to mock order:', rzpErr?.message || rzpErr);
            razorpayOrderId = `order_mock_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
        }
    }
    // Store Pending Order in PostgreSQL
    const order = await prisma.order.create({
        data: {
            buyerId: buyer.id,
            totalAmount: finalAmount,
            discountAmount,
            status: 'PENDING',
            razorpayOrderId,
            negotiationSessionId,
            items: {
                create: {
                    productId: product.id,
                    originalPrice,
                    discountApplied: discountAmount,
                    finalPrice: finalAmount,
                },
            },
        },
    });
    const isMockOrder = razorpayOrderId.startsWith('order_mock_');
    return {
        canProceed: true,
        orderId: order.id,
        razorpayOrderId,
        razorpayKeyId: isMockOrder ? undefined : process.env.RAZORPAY_KEY_ID,
        isDemoMode: isMockMode || isMockOrder || isTestKey,
        amount: finalAmount,
        currency: 'INR',
        budgetExceeded: false,
        buyerBudget: buyerMaxBudget,
        isNegotiated,
        message: isNegotiated
            ? `Negotiated order locked at ₹${finalAmount} (Saved: ₹${discountAmount} via AI Handshake Protocol). Ready for demo checkout.`
            : `Order initialized for ₹${finalAmount}. Ready for demo payment.`,
    };
}
/**
 * Verifies Razorpay payment signature and transactionally grants access.
 * If signature verification fails or an error occurs, rolls back cleanly and revokes access.
 */
export async function verifyAndFulfillOrder(params) {
    const order = await prisma.order.findUnique({
        where: { id: params.orderId },
        include: { items: true, buyer: true },
    });
    if (!order) {
        throw new Error('Order not found');
    }
    // Prevent IDOR: only the buyer who created the order may verify/fulfill it
    if (order.buyer.userId !== params.buyerUserId) {
        throw new Error('Unauthorized to verify or fulfill this order.');
    }
    if (order.status === 'COMPLETED') {
        return { success: true, message: 'Order already fulfilled.' };
    }
    if (order.status !== 'PENDING') {
        throw new Error(`Order cannot be verified because its status is ${order.status}.`);
    }
    const isMockOrder = Boolean(order.razorpayOrderId?.startsWith('order_mock_'));
    // Non-mock Razorpay orders MUST provide a valid HMAC-SHA256 signature
    if (!isMockOrder) {
        const keySecret = process.env.RAZORPAY_KEY_SECRET;
        if (!keySecret || !params.razorpaySignature) {
            await failAndRollbackOrder({
                orderId: order.id,
                buyerUserId: params.buyerUserId,
                reason: 'missing_signature',
            });
            throw new Error('Missing Razorpay payment signature. Verification failed and order rolled back.');
        }
        const text = `${order.razorpayOrderId}|${params.razorpayPaymentId}`;
        const expectedSignature = crypto
            .createHmac('sha256', keySecret)
            .update(text)
            .digest('hex');
        const expectedBuf = Buffer.from(expectedSignature, 'utf8');
        const providedBuf = Buffer.from(params.razorpaySignature, 'utf8');
        const signaturesMatch = expectedBuf.length === providedBuf.length && crypto.timingSafeEqual(expectedBuf, providedBuf);
        if (!signaturesMatch) {
            // Clean transactional rollback of any tentative access and mark order FAILED
            await failAndRollbackOrder({
                orderId: order.id,
                buyerUserId: params.buyerUserId,
                reason: 'invalid_signature',
            });
            throw new Error('Invalid Razorpay signature. Transaction verification failed and access rolled back.');
        }
    }
    else if (!isMockMode && !order.razorpayOrderId) {
        throw new Error('Invalid mock order state.');
    }
    try {
        // Transactionally update Order from PENDING -> COMPLETED and grant UserAccess
        return await prisma.$transaction(async (tx) => {
            const claim = await tx.order.updateMany({
                where: { id: order.id, status: 'PENDING' },
                data: {
                    status: 'COMPLETED',
                    razorpayPaymentId: params.razorpayPaymentId,
                },
            });
            if (claim.count === 0) {
                throw new Error('Order state changed concurrently; please refresh.');
            }
            const updatedOrder = await tx.order.findUnique({ where: { id: order.id } });
            for (const item of order.items) {
                await tx.userAccess.upsert({
                    where: {
                        buyerId_productId: {
                            buyerId: order.buyerId,
                            productId: item.productId,
                        },
                    },
                    create: {
                        buyerId: order.buyerId,
                        productId: item.productId,
                        orderId: order.id,
                    },
                    update: {
                        orderId: order.id,
                    },
                });
            }
            return {
                success: true,
                order: updatedOrder,
                message: 'Payment verified! Access granted to virtual products in your library.',
            };
        });
    }
    catch (txErr) {
        // On any failure during fulfillment, trigger rollback to guarantee no orphaned subscription
        await failAndRollbackOrder({
            orderId: order.id,
            reason: `Fulfillment error: ${txErr.message}`,
        });
        throw txErr;
    }
}
/**
 * Atomic rollback of an order and cancellation of associated digital access/subscription.
 * Triggered on payment failure, gateway decline, timeout, or buyer cancellation.
 */
export async function failAndRollbackOrder(params) {
    const { orderId, reason, buyerUserId } = params;
    return await prisma.$transaction(async (tx) => {
        const order = await tx.order.findUnique({
            where: { id: orderId },
            include: { buyer: true, items: true },
        });
        if (!order) {
            throw new Error(`Order '${orderId}' not found for rollback.`);
        }
        if (buyerUserId && order.buyer.userId !== buyerUserId) {
            throw new Error('Unauthorized to modify this order.');
        }
        if (order.status === 'COMPLETED' && buyerUserId) {
            throw new Error('Cannot cancel an already completed order.');
        }
        // 1. Rollback & delete any UserAccess / subscription / entitlement linked to this order
        const deletedAccess = await tx.userAccess.deleteMany({
            where: {
                orderId: order.id,
            },
        });
        // 2. Also ensure for all items in this order, if an access entry matches this buyer and product, remove it
        for (const item of order.items) {
            await tx.userAccess.deleteMany({
                where: {
                    buyerId: order.buyerId,
                    productId: item.productId,
                    orderId: order.id,
                },
            });
        }
        // 3. Update order status to FAILED or CANCELLED
        const updatedOrder = await tx.order.update({
            where: { id: order.id },
            data: {
                status: 'FAILED',
                razorpayPaymentId: reason ? `failed:${reason.substring(0, 50)}` : 'failed',
            },
        });
        return {
            success: true,
            rolledBack: true,
            orderId: updatedOrder.id,
            status: updatedOrder.status,
            revokedAccessCount: deletedAccess.count,
            message: `Transaction rolled back. Access revoked and order cancelled (${reason || 'Payment unconfirmed'}).`,
        };
    });
}
