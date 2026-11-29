import { prisma } from '../lib/prisma.js';
import { calculateProductPrice } from './discount.service.js';
import Razorpay from 'razorpay';
import crypto from 'crypto';
const isMockMode = process.env.MOCK_MODE === 'true' || !process.env.RAZORPAY_KEY_ID;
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
 * 2. Fetches real price and active discounts from PostgreSQL.
 * 3. Enforces buyer budget constraint.
 * 4. Generates a secure Order & Razorpay Order record.
 */
export async function createValidatedOrder(buyerUserId, productId) {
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
    // Deterministic price calculation
    const pricing = await calculateProductPrice(product.id, product.merchantId);
    const finalAmount = pricing.finalPrice;
    const buyerMaxBudget = buyer.budgetMax ? Number(buyer.budgetMax) : null;
    // Enforce buyer's budget constraint
    if (buyerMaxBudget !== null && finalAmount > buyerMaxBudget) {
        return {
            canProceed: false,
            amount: finalAmount,
            currency: 'INR',
            budgetExceeded: true,
            buyerBudget: buyerMaxBudget,
            message: `Transaction blocked: Total price (₹${finalAmount}) exceeds your set budget limit of ₹${buyerMaxBudget}.`,
        };
    }
    // Create Razorpay Order
    let razorpayOrderId;
    if (isMockMode || !razorpayClient) {
        razorpayOrderId = `order_mock_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    }
    else {
        const rzpOrder = await razorpayClient.orders.create({
            amount: Math.round(finalAmount * 100), // amount in paise
            currency: 'INR',
            receipt: `rcpt_${buyer.id.substring(0, 8)}_${Date.now()}`,
            notes: {
                buyerId: buyer.id,
                productId: product.id,
                productTitle: product.title,
            },
        });
        razorpayOrderId = rzpOrder.id;
    }
    // Store Pending Order in PostgreSQL
    const order = await prisma.order.create({
        data: {
            buyerId: buyer.id,
            totalAmount: finalAmount,
            discountAmount: pricing.discountAmount,
            status: 'PENDING',
            razorpayOrderId,
            items: {
                create: {
                    productId: product.id,
                    originalPrice: pricing.originalPrice,
                    discountApplied: pricing.discountAmount,
                    finalPrice: pricing.finalPrice,
                },
            },
        },
    });
    return {
        canProceed: true,
        orderId: order.id,
        razorpayOrderId,
        amount: finalAmount,
        currency: 'INR',
        budgetExceeded: false,
        buyerBudget: buyerMaxBudget,
        message: `Order initialized successfully for ₹${finalAmount} (Discount saved: ₹${pricing.discountAmount}). Proceed to payment.`,
    };
}
/**
 * Verifies Razorpay payment signature and immediately grants virtual access to the digital course/ebook/tool.
 */
export async function verifyAndFulfillOrder(params) {
    const order = await prisma.order.findUnique({
        where: { id: params.orderId },
        include: { items: true, buyer: true },
    });
    if (!order) {
        throw new Error('Order not found');
    }
    if (order.status === 'COMPLETED') {
        return { success: true, message: 'Order already fulfilled.' };
    }
    // Signature verification (unless mock mode)
    if (!isMockMode && process.env.RAZORPAY_KEY_SECRET && params.razorpaySignature) {
        const text = `${order.razorpayOrderId}|${params.razorpayPaymentId}`;
        const expectedSignature = crypto
            .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
            .update(text)
            .digest('hex');
        if (expectedSignature !== params.razorpaySignature) {
            await prisma.order.update({
                where: { id: order.id },
                data: { status: 'FAILED' },
            });
            throw new Error('Invalid Razorpay signature. Transaction verification failed.');
        }
    }
    // Transactionally update Order to COMPLETED and grant UserAccess
    return await prisma.$transaction(async (tx) => {
        const updatedOrder = await tx.order.update({
            where: { id: order.id },
            data: {
                status: 'COMPLETED',
                razorpayPaymentId: params.razorpayPaymentId,
            },
        });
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
