import { prisma } from '../../lib/prisma.js';
import { calculateProductPrice } from '../discount.service.js';
import { createValidatedOrder } from '../transaction.service.js';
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
            name: 'setBudgetConstraint',
            description: 'Set or update the buyer maximum spending budget constraint.',
            parameters: {
                type: 'object',
                properties: {
                    maxBudget: { type: 'number', description: 'Maximum budget in INR' },
                },
                required: ['maxBudget'],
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
            const updated = await prisma.buyerProfile.update({
                where: { id: user.buyerProfileId },
                data: { budgetMax: args.maxBudget },
            });
            return {
                success: true,
                maxBudget: Number(updated.budgetMax),
                message: `Your budget constraint has been set to ₹${args.maxBudget}. Future purchases exceeding this will be blocked.`,
            };
        }
        case 'prepareCheckout': {
            return await createValidatedOrder(user.id, args.productId);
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
