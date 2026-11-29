import { createValidatedOrder, verifyAndFulfillOrder } from '../services/transaction.service.js';
import { prisma } from '../lib/prisma.js';
export async function checkoutProduct(req, res) {
    try {
        const { productId } = req.body;
        if (!productId) {
            return res.status(400).json({ error: 'productId is required' });
        }
        const orderResult = await createValidatedOrder(req.user.id, productId);
        return res.json(orderResult);
    }
    catch (err) {
        return res.status(400).json({ error: err.message });
    }
}
export async function verifyPayment(req, res) {
    try {
        const { orderId, razorpayPaymentId, razorpaySignature } = req.body;
        if (!orderId || !razorpayPaymentId) {
            return res.status(400).json({ error: 'orderId and razorpayPaymentId are required' });
        }
        const result = await verifyAndFulfillOrder({
            orderId,
            razorpayPaymentId,
            razorpaySignature,
        });
        return res.json(result);
    }
    catch (err) {
        return res.status(400).json({ error: err.message });
    }
}
export async function getBuyerLibrary(req, res) {
    try {
        const buyerProfileId = req.user.buyerProfileId;
        if (!buyerProfileId) {
            return res.status(400).json({ error: 'Buyer profile not found' });
        }
        const entitlements = await prisma.userAccess.findMany({
            where: { buyerId: buyerProfileId },
            include: {
                product: {
                    include: {
                        merchant: { select: { storeName: true } },
                    },
                },
            },
            orderBy: { grantedAt: 'desc' },
        });
        return res.json({
            count: entitlements.length,
            library: entitlements.map((e) => ({
                accessId: e.id,
                productId: e.product.id,
                title: e.product.title,
                type: e.product.type,
                category: e.product.category,
                merchantName: e.product.merchant.storeName,
                grantedAt: e.grantedAt,
                // Full unlocked digital content (course modules, ebook text, tool download/instructions)
                content: e.product.content,
                metadata: e.product.metadata,
            })),
        });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
}
