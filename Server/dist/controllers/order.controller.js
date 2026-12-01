import { createValidatedOrder, verifyAndFulfillOrder, failAndRollbackOrder, } from '../services/transaction.service.js';
import { prisma } from '../lib/prisma.js';
export async function checkoutProduct(req, res) {
    try {
        const { productId, agreementToken } = req.body;
        if (!productId) {
            return res.status(400).json({ error: 'productId is required' });
        }
        const orderResult = await createValidatedOrder(req.user.id, productId, agreementToken);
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
            buyerUserId: req.user.id,
            razorpayPaymentId,
            razorpaySignature,
        });
        return res.json(result);
    }
    catch (err) {
        return res.status(400).json({ error: err.message });
    }
}
export async function cancelOrderPayment(req, res) {
    try {
        const { orderId, reason } = req.body;
        if (!orderId) {
            return res.status(400).json({ error: 'orderId is required' });
        }
        const result = await failAndRollbackOrder({
            orderId,
            reason: reason || 'Payment cancelled or declined by user',
            buyerUserId: req.user.id,
        });
        return res.json(result);
    }
    catch (err) {
        return res.status(400).json({ error: err.message });
    }
}
export async function getBuyerLibrary(req, res) {
    try {
        let buyerProfileId = req.user.buyerProfileId;
        if (!buyerProfileId) {
            const buyer = await prisma.buyerProfile.findUnique({
                where: { userId: req.user.id },
            });
            buyerProfileId = buyer?.id;
        }
        if (!buyerProfileId) {
            return res.json({ count: 0, library: [] });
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
