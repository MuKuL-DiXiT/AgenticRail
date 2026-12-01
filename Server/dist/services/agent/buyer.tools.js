import { prisma } from '../../lib/prisma.js';
import { calculateProductPrice } from '../discount.service.js';
import { createValidatedOrder } from '../transaction.service.js';
import { NegotiationEngine } from '../negotiation.service.js';
export const buyerToolDefinitions = [
    {
        type: 'function',
        function: {
            name: 'searchMarketplace',
            description: 'Search public virtual products (courses, ebooks, tools) across all merchants with live discounts.',
            parameters: {
                type: 'object',
                properties: {
                    query: { type: 'string', description: 'Search keywords in title or description' },
                    category: { type: 'string', description: 'Category filter (e.g. Programming, Marketing)' },
                    type: { type: 'string', enum: ['EBOOK', 'COURSE', 'TOOL', 'OTHER'], description: 'Product type' },
                    maxPrice: { type: 'number', description: 'Maximum price limit in INR' },
                },
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'negotiatePrice',
            description: 'Dispatch the buyer agent to negotiate the price of a virtual product directly with the creator agent using the bilateral Handshake Protocol. Attempts to secure the best discount within budget.',
            parameters: {
                type: 'object',
                properties: {
                    productId: { type: 'string', description: 'ID of the product to negotiate on. If unknown, search first or pass title.' },
                    targetDiscountPercent: { type: 'number', description: 'Target discount percentage buyer aims for (e.g. 15 for 15% off)' },
                    maxBudget: { type: 'number', description: 'Maximum price ceiling buyer is willing to pay' },
                },
                required: ['productId'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'setBudgetConstraint',
            description: 'Set or update the buyer maximum spending budget ceiling or daily spending limit.',
            parameters: {
                type: 'object',
                properties: {
                    maxBudget: { type: 'number', description: 'Per-purchase ceiling in INR' },
                    dailySpendingLimit: { type: 'number', description: 'Maximum total spending limit allowed per day in INR' },
                },
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'prepareCheckout',
            description: 'Validate price against budget, apply discounts, and generate a secure Razorpay order.',
            parameters: {
                type: 'object',
                properties: {
                    productId: { type: 'string', description: 'The product ID to purchase' },
                },
                required: ['productId'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'viewPurchasedLibrary',
            description: 'View all virtual courses, ebooks, and tools already owned by the buyer.',
            parameters: {
                type: 'object',
                properties: {},
            },
        },
    },
];
export async function executeBuyerTool(toolName, args, user) {
    switch (toolName) {
        case 'searchMarketplace': {
            const where = { isPublished: true }; // STRICT: only published products
            if (args.type)
                where.type = args.type;
            if (args.category)
                where.category = { contains: args.category, mode: 'insensitive' };
            if (args.query) {
                where.OR = [
                    { title: { contains: args.query, mode: 'insensitive' } },
                    { description: { contains: args.query, mode: 'insensitive' } },
                ];
            }
            const products = await prisma.product.findMany({
                where,
                include: {
                    merchant: { select: { storeName: true } },
                },
                take: 20,
            });
            // Augment each product with current real-time discount calculation
            const catalog = await Promise.all(products.map(async (p) => {
                const pricing = await calculateProductPrice(p.id, p.merchantId);
                return {
                    id: p.id,
                    title: p.title,
                    description: p.description,
                    type: p.type,
                    category: p.category,
                    storeName: p.merchant.storeName,
                    originalPrice: pricing.originalPrice,
                    discountPercentage: pricing.discountPercentage,
                    finalPrice: pricing.finalPrice,
                };
            }));
            // Filter by maxPrice if supplied
            const filtered = args.maxPrice
                ? catalog.filter((item) => item.finalPrice <= args.maxPrice)
                : catalog;
            return {
                count: filtered.length,
                results: filtered,
            };
        }
        case 'setBudgetConstraint': {
            if (!user.buyerProfileId) {
                throw new Error('Buyer profile not found.');
            }
            const data = {};
            if (args.maxBudget !== undefined) {
                const val = Number(args.maxBudget);
                if (!Number.isFinite(val) || val < 0)
                    throw new Error('maxBudget must be a non-negative number.');
                data.budgetMax = val;
            }
            if (args.dailySpendingLimit !== undefined) {
                const val = Number(args.dailySpendingLimit);
                if (!Number.isFinite(val) || val < 0)
                    throw new Error('dailySpendingLimit must be a non-negative number.');
                data.dailySpendingLimit = val;
            }
            const updated = await prisma.buyerProfile.update({
                where: { id: user.buyerProfileId },
                data,
            });
            return {
                success: true,
                maxBudget: updated.budgetMax ? Number(updated.budgetMax) : null,
                dailySpendingLimit: updated.dailySpendingLimit ? Number(updated.dailySpendingLimit) : null,
                message: `Spending constraints updated: Max purchase ceiling is ₹${updated.budgetMax || 'unlimited'} and daily spending limit is ₹${updated.dailySpendingLimit || 'unlimited'}.`,
            };
        }
        case 'negotiatePrice': {
            let targetProductId = args.productId;
            const product = await prisma.product.findFirst({
                where: {
                    OR: [
                        { id: targetProductId },
                        { title: { contains: targetProductId, mode: 'insensitive' } },
                    ],
                    isPublished: true,
                },
            });
            if (!product) {
                throw new Error(`Product not found with ID or title matching '${args.productId}'.`);
            }
            const negotiationResult = await NegotiationEngine.runBilateralNegotiation({
                buyerUserId: user.id,
                productId: product.id,
                buyerTargetDiscount: args.targetDiscountPercent !== undefined ? Number(args.targetDiscountPercent) : undefined,
                buyerMaxBudget: args.maxBudget !== undefined ? Number(args.maxBudget) : undefined,
            });
            return {
                status: negotiationResult.status,
                productTitle: negotiationResult.productTitle,
                basePrice: negotiationResult.basePrice,
                finalAgreedPrice: negotiationResult.finalAgreedPrice,
                discountPercentage: negotiationResult.discountPercentage,
                roundsCount: negotiationResult.roundsCount,
                agreementToken: negotiationResult.agreementToken,
                transcript: negotiationResult.transcript,
                message: negotiationResult.status === 'AGREED'
                    ? `Negotiation successful: Handshake closed at ₹${negotiationResult.finalAgreedPrice} (${negotiationResult.discountPercentage}% discount on asking price ₹${negotiationResult.basePrice}) across ${negotiationResult.roundsCount} protocol rounds. Agreement token generated.`
                    : `Negotiation ended in stalemate: Neither party could bridge the price spread within confidential reservation constraints.`,
            };
        }
        case 'prepareCheckout': {
            return await createValidatedOrder(user.id, args.productId, args.agreementToken);
        }
        case 'viewPurchasedLibrary': {
            if (!user.buyerProfileId) {
                throw new Error('Buyer profile not found.');
            }
            const entitlements = await prisma.userAccess.findMany({
                where: { buyerId: user.buyerProfileId },
                include: {
                    product: {
                        include: { merchant: { select: { storeName: true } } },
                    },
                },
            });
            return {
                count: entitlements.length,
                library: entitlements.map((e) => ({
                    accessId: e.id,
                    productId: e.product.id,
                    title: e.product.title,
                    type: e.product.type,
                    category: e.product.category,
                    merchant: e.product.merchant.storeName,
                    grantedAt: e.grantedAt,
                    // Content is accessible since ownership is verified
                    hasContentUnlocked: Boolean(e.product.content),
                })),
            };
        }
        default:
            throw new Error(`Unknown buyer tool: ${toolName}`);
    }
}
