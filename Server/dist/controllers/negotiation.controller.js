import { NegotiationEngine } from '../services/negotiation.service.js';
import { prisma } from '../lib/prisma.js';
/**
 * Executes a full bilateral negotiation handshake between Buyer Agent and Creator Agent.
 */
export async function executeNegotiationSession(req, res) {
    try {
        const { productId, targetDiscountPercent, maxBudget } = req.body;
        if (!productId) {
            return res.status(400).json({ error: 'productId is required to initiate negotiation.' });
        }
        const result = await NegotiationEngine.runBilateralNegotiation({
            buyerUserId: req.user.id,
            productId,
            buyerTargetDiscount: targetDiscountPercent !== undefined ? Number(targetDiscountPercent) : undefined,
            buyerMaxBudget: maxBudget !== undefined ? Number(maxBudget) : undefined,
        });
        return res.json(result);
    }
    catch (err) {
        return res.status(400).json({ error: err.message || 'Negotiation protocol error.' });
    }
}
/**
 * Creator gets their current confidential negotiation policy and history
 */
export async function getCreatorNegotiationPolicy(req, res) {
    try {
        const merchantId = req.user.merchantProfileId;
        if (!merchantId) {
            return res.status(400).json({ error: 'Creator profile not found.' });
        }
        const profile = await prisma.merchantProfile.findUnique({
            where: { id: merchantId },
            select: {
                id: true,
                storeName: true,
                maxDiscountCap: true,
                negotiationStrategy: true,
                negotiationRules: true,
            },
        });
        const recentSessions = await prisma.negotiationSession.findMany({
            where: { merchantId },
            include: {
                product: { select: { id: true, title: true, basePrice: true } },
            },
            orderBy: { createdAt: 'desc' },
            take: 10,
        });
        return res.json({
            policy: profile,
            recentSessions: recentSessions.map((s) => ({
                id: s.id,
                productId: s.productId,
                productTitle: s.product.title,
                status: s.status,
                initialPrice: Number(s.initialAskingPrice),
                agreedPrice: s.finalAgreedPrice ? Number(s.finalAgreedPrice) : null,
                discountPercentage: s.discountPercentage ? Number(s.discountPercentage) : null,
                roundsCount: s.roundsCount,
                createdAt: s.createdAt,
            })),
        });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
}
/**
 * Creator updates their confidential store-wide negotiation policy
 */
export async function updateCreatorNegotiationPolicy(req, res) {
    try {
        const merchantId = req.user.merchantProfileId;
        if (!merchantId) {
            return res.status(400).json({ error: 'Creator profile not found.' });
        }
        const { maxDiscountCap, negotiationStrategy, negotiationRules } = req.body;
        if (maxDiscountCap !== undefined) {
            const cap = Number(maxDiscountCap);
            if (!Number.isFinite(cap) || cap < 0 || cap > 60) {
                return res.status(400).json({ error: 'maxDiscountCap must be between 0 and 60%.' });
            }
        }
        if (negotiationStrategy !== undefined) {
            const strat = String(negotiationStrategy).toUpperCase();
            if (!['FIRM', 'BALANCED', 'GENEROUS'].includes(strat)) {
                return res.status(400).json({ error: 'negotiationStrategy must be FIRM, BALANCED, or GENEROUS.' });
            }
        }
        const updated = await prisma.merchantProfile.update({
            where: { id: merchantId },
            data: {
                ...(maxDiscountCap !== undefined ? { maxDiscountCap: Number(maxDiscountCap) } : {}),
                ...(negotiationStrategy !== undefined ? { negotiationStrategy: String(negotiationStrategy).toUpperCase() } : {}),
                ...(negotiationRules !== undefined ? { negotiationRules } : {}),
            },
            select: {
                id: true,
                storeName: true,
                maxDiscountCap: true,
                negotiationStrategy: true,
                negotiationRules: true,
            },
        });
        return res.json({
            success: true,
            message: 'Confidential creator negotiation policy updated successfully.',
            policy: updated,
        });
    }
    catch (err) {
        return res.status(400).json({ error: err.message });
    }
}
/**
 * Buyer gets their negotiation strategy, daily limits & preferences
 */
export async function getBuyerNegotiationStrategy(req, res) {
    try {
        if (!req.user) {
            return res.status(401).json({ error: 'Authentication required.' });
        }
        // Find or auto-provision buyer profile for user
        let buyer = await prisma.buyerProfile.findFirst({
            where: {
                OR: [
                    ...(req.user.buyerProfileId ? [{ id: req.user.buyerProfileId }] : []),
                    { userId: req.user.id },
                ],
            },
            include: {
                user: { select: { name: true, email: true, role: true, createdAt: true } },
            },
        });
        if (!buyer) {
            buyer = await prisma.buyerProfile.create({
                data: {
                    userId: req.user.id,
                    budgetMax: null,
                    dailySpendingLimit: null,
                    targetDiscountPercent: 15.0,
                    negotiationStrategy: 'BALANCED',
                },
                include: {
                    user: { select: { name: true, email: true, role: true, createdAt: true } },
                },
            });
            req.user.buyerProfileId = buyer.id;
        }
        const buyerId = buyer.id;
        // Calculate spent today - strictly COMPLETED orders
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);
        const todayOrders = await prisma.order.findMany({
            where: {
                buyerId,
                createdAt: { gte: startOfToday },
                status: 'COMPLETED',
            },
            include: {
                items: {
                    include: {
                        product: {
                            select: {
                                id: true,
                                title: true,
                                type: true,
                                category: true,
                                basePrice: true,
                            },
                        },
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
        const spentToday = todayOrders.reduce((sum, ord) => sum + Number(ord.totalAmount), 0);
        // List of items successfully purchased today
        const todayPurchases = todayOrders.flatMap((ord) => ord.items.map((item) => ({
            orderId: ord.id,
            productId: item.productId,
            title: item.product.title,
            type: item.product.type,
            category: item.product.category,
            originalPrice: Number(item.originalPrice),
            finalPrice: Number(item.finalPrice),
            discountSaved: Number(item.discountApplied),
            purchasedAt: ord.createdAt,
            paymentId: ord.razorpayPaymentId,
        })));
        // Fetch recent bilateral negotiations for this buyer
        const recentSessions = await prisma.negotiationSession.findMany({
            where: { buyerId },
            include: {
                product: { select: { id: true, title: true, basePrice: true, category: true, type: true } },
            },
            orderBy: { createdAt: 'desc' },
            take: 10,
        });
        return res.json({
            strategy: {
                id: buyer.id,
                budgetMax: buyer.budgetMax !== null ? Number(buyer.budgetMax) : null,
                dailySpendingLimit: buyer.dailySpendingLimit !== null ? Number(buyer.dailySpendingLimit) : null,
                targetDiscountPercent: buyer.targetDiscountPercent !== null ? Number(buyer.targetDiscountPercent) : 15,
                negotiationStrategy: buyer.negotiationStrategy || 'BALANCED',
                spentToday,
            },
            todayPurchases,
            user: buyer.user,
            recentSessions: recentSessions.map((s) => ({
                id: s.id,
                productId: s.productId,
                productTitle: s.product.title,
                productCategory: s.product.category,
                productType: s.product.type,
                status: s.status,
                initialPrice: Number(s.initialAskingPrice),
                agreedPrice: s.finalAgreedPrice ? Number(s.finalAgreedPrice) : null,
                discountPercentage: s.discountPercentage ? Number(s.discountPercentage) : null,
                savings: s.finalAgreedPrice ? Math.max(0, Number(s.initialAskingPrice) - Number(s.finalAgreedPrice)) : 0,
                roundsCount: s.roundsCount,
                agreementToken: s.agreementToken,
                expiresAt: s.expiresAt,
                createdAt: s.createdAt,
            })),
        });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
}
/**
 * Buyer updates their negotiation strategy & budget ceiling / daily limit
 */
export async function updateBuyerNegotiationStrategy(req, res) {
    try {
        if (!req.user) {
            return res.status(401).json({ error: 'Authentication required.' });
        }
        // Find or auto-provision buyer profile for user
        let buyer = await prisma.buyerProfile.findFirst({
            where: {
                OR: [
                    ...(req.user.buyerProfileId ? [{ id: req.user.buyerProfileId }] : []),
                    { userId: req.user.id },
                ],
            },
        });
        if (!buyer) {
            buyer = await prisma.buyerProfile.create({
                data: {
                    userId: req.user.id,
                    budgetMax: null,
                    dailySpendingLimit: null,
                    targetDiscountPercent: 15.0,
                    negotiationStrategy: 'BALANCED',
                },
            });
            req.user.buyerProfileId = buyer.id;
        }
        const buyerId = buyer.id;
        const { budgetMax, dailySpendingLimit, targetDiscountPercent, negotiationStrategy } = req.body;
        if (budgetMax !== undefined && budgetMax !== null && budgetMax !== '') {
            const b = Number(budgetMax);
            if (!Number.isFinite(b) || b < 0) {
                return res.status(400).json({ error: 'budgetMax must be a valid non-negative number.' });
            }
        }
        if (dailySpendingLimit !== undefined && dailySpendingLimit !== null && dailySpendingLimit !== '') {
            const d = Number(dailySpendingLimit);
            if (!Number.isFinite(d) || d < 0) {
                return res.status(400).json({ error: 'dailySpendingLimit must be a valid non-negative number.' });
            }
        }
        if (targetDiscountPercent !== undefined) {
            const t = Number(targetDiscountPercent);
            if (!Number.isFinite(t) || t < 0 || t > 50) {
                return res.status(400).json({ error: 'targetDiscountPercent must be between 0 and 50%.' });
            }
        }
        if (negotiationStrategy !== undefined) {
            const strat = String(negotiationStrategy).toUpperCase();
            if (!['AGGRESSIVE', 'BALANCED', 'PRAGMATIC'].includes(strat)) {
                return res.status(400).json({ error: 'negotiationStrategy must be AGGRESSIVE, BALANCED, or PRAGMATIC.' });
            }
        }
        const updated = await prisma.buyerProfile.update({
            where: { id: buyerId },
            data: {
                ...(budgetMax !== undefined ? { budgetMax: budgetMax === null || budgetMax === '' ? null : Number(budgetMax) } : {}),
                ...(dailySpendingLimit !== undefined ? { dailySpendingLimit: dailySpendingLimit === null || dailySpendingLimit === '' ? null : Number(dailySpendingLimit) } : {}),
                ...(targetDiscountPercent !== undefined ? { targetDiscountPercent: Number(targetDiscountPercent) } : {}),
                ...(negotiationStrategy !== undefined ? { negotiationStrategy: String(negotiationStrategy).toUpperCase() } : {}),
            },
            select: {
                id: true,
                budgetMax: true,
                dailySpendingLimit: true,
                targetDiscountPercent: true,
                negotiationStrategy: true,
            },
        });
        return res.json({
            success: true,
            message: 'Buyer negotiation preferences and daily limits updated successfully.',
            strategy: {
                id: updated.id,
                budgetMax: updated.budgetMax !== null ? Number(updated.budgetMax) : null,
                dailySpendingLimit: updated.dailySpendingLimit !== null ? Number(updated.dailySpendingLimit) : null,
                targetDiscountPercent: updated.targetDiscountPercent !== null ? Number(updated.targetDiscountPercent) : 15,
                negotiationStrategy: updated.negotiationStrategy,
            },
        });
    }
    catch (err) {
        return res.status(400).json({ error: err.message });
    }
}
