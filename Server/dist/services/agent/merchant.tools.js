import { prisma } from '../../lib/prisma.js';
export const merchantToolDefinitions = [
    {
        type: 'function',
        function: {
            name: 'createOrUpdateProduct',
            description: 'Create a new virtual product (course, ebook, or tool) or update an existing one.',
            parameters: {
                type: 'object',
                properties: {
                    productId: { type: 'string', description: 'Existing product ID if updating, omit if creating new' },
                    title: { type: 'string', description: 'Product title' },
                    description: { type: 'string', description: 'Public marketing description' },
                    type: { type: 'string', enum: ['EBOOK', 'COURSE', 'TOOL', 'OTHER'], description: 'Type of virtual good' },
                    category: { type: 'string', description: 'Category e.g. Programming, Marketing, Design' },
                    basePrice: { type: 'number', description: 'Base price in INR' },
                    content: { type: 'string', description: 'The actual digital content (markdown chapters, course modules, or tool instructions)' },
                    isPublished: { type: 'boolean', description: 'Set true to publish on marketplace, false to keep as private draft' },
                    isNegotiable: { type: 'boolean', description: 'Whether buyer agent can negotiate on price (default true)' },
                    maxDiscountCap: { type: 'number', description: 'Confidential maximum discount cap % allowed for this item during agent negotiations (e.g. 15 for 15%)' },
                    minFloorPrice: { type: 'number', description: 'Confidential minimum floor price in INR below which no offer is accepted (e.g. 4500 on 5000 item)' },
                },
                required: ['title', 'description', 'type', 'category', 'basePrice'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'configureNegotiationPolicy',
            description: 'Set or update the creator confidential pricing rules, discount caps, and negotiation posture. These limits are strictly private and never leaked to buyers.',
            parameters: {
                type: 'object',
                properties: {
                    maxDiscountCap: { type: 'number', description: 'Store-wide maximum allowable discount percentage cap (e.g. 15 for 15%)' },
                    negotiationStrategy: { type: 'string', enum: ['FIRM', 'BALANCED', 'GENEROUS'], description: 'Negotiation posture: FIRM (slow concessions, protects margin), BALANCED (fair compromise), GENEROUS (higher concession rate to close volume)' },
                    customRulesNote: { type: 'string', description: 'Specific rules or policy notes regarding category caps or minimum volume' },
                },
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'createDiscountRule',
            description: 'Create a discount on a single product or a group/category of products.',
            parameters: {
                type: 'object',
                properties: {
                    title: { type: 'string', description: 'Name of the promotion, e.g. Summer Sale 20%' },
                    percentage: { type: 'number', description: 'Discount percentage (1 to 100)' },
                    scope: { type: 'string', enum: ['SINGLE_PRODUCT', 'GROUP_CATEGORY', 'STORE_WIDE'], description: 'Scope of the discount' },
                    productId: { type: 'string', description: 'Product ID (required if scope is SINGLE_PRODUCT)' },
                    category: { type: 'string', description: 'Category name (required if scope is GROUP_CATEGORY)' },
                    durationDays: { type: 'number', description: 'Number of days the discount will be active (optional)' },
                },
                required: ['title', 'percentage', 'scope'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'listMyProducts',
            description: 'List all virtual products, drafts, and active discounts belonging to this merchant.',
            parameters: {
                type: 'object',
                properties: {
                    onlyPublished: { type: 'boolean', description: 'Filter only published products' },
                },
            },
        },
    },
];
export async function executeMerchantTool(toolName, args, user) {
    if (!user.merchantProfileId) {
        throw new Error('User does not have an active merchant profile.');
    }
    const merchantId = user.merchantProfileId;
    switch (toolName) {
        case 'updateProduct':
        case 'createOrUpdateProduct': {
            const targetId = args.productId || args.id;
            if (targetId) {
                // Update existing - verify ownership
                const existing = await prisma.product.findFirst({
                    where: { id: targetId, merchantId },
                });
                if (!existing) {
                    // If not found by ID, try searching by title for this merchant
                    const byTitle = await prisma.product.findFirst({
                        where: { merchantId, title: { contains: args.title || '', mode: 'insensitive' } },
                        orderBy: { updatedAt: 'desc' }
                    });
                    if (byTitle) {
                        const updated = await prisma.product.update({
                            where: { id: byTitle.id },
                            data: {
                                title: args.title ?? byTitle.title,
                                description: args.description ?? byTitle.description,
                                type: args.type ?? byTitle.type,
                                category: args.category ?? byTitle.category,
                                basePrice: args.basePrice !== undefined ? Number(args.basePrice) : byTitle.basePrice,
                                content: args.content ?? byTitle.content,
                                isPublished: args.isPublished !== undefined ? Boolean(args.isPublished) : byTitle.isPublished,
                                isNegotiable: args.isNegotiable !== undefined ? Boolean(args.isNegotiable) : byTitle.isNegotiable,
                                maxDiscountCap: args.maxDiscountCap !== undefined ? Number(args.maxDiscountCap) : byTitle.maxDiscountCap,
                                minFloorPrice: args.minFloorPrice !== undefined ? Number(args.minFloorPrice) : byTitle.minFloorPrice,
                            },
                        });
                        return {
                            success: true,
                            product: updated,
                            message: `Updated product "${updated.title}" (Status: ${updated.isPublished ? 'Published' : 'Private Draft'}, Negotiable: ${updated.isNegotiable ? 'Yes' : 'No'}).`,
                        };
                    }
                    throw new Error('Product not found or not owned by you.');
                }
                const updated = await prisma.product.update({
                    where: { id: targetId },
                    data: {
                        title: args.title ?? existing.title,
                        description: args.description ?? existing.description,
                        type: args.type ?? existing.type,
                        category: args.category ?? existing.category,
                        basePrice: args.basePrice !== undefined ? Number(args.basePrice) : existing.basePrice,
                        content: args.content ?? existing.content,
                        isPublished: args.isPublished !== undefined ? Boolean(args.isPublished) : existing.isPublished,
                        isNegotiable: args.isNegotiable !== undefined ? Boolean(args.isNegotiable) : existing.isNegotiable,
                        maxDiscountCap: args.maxDiscountCap !== undefined ? Number(args.maxDiscountCap) : existing.maxDiscountCap,
                        minFloorPrice: args.minFloorPrice !== undefined ? Number(args.minFloorPrice) : existing.minFloorPrice,
                    },
                });
                return {
                    success: true,
                    product: updated,
                    message: `Product updated successfully (Status: ${updated.isPublished ? 'Published' : 'Private Draft'}, Negotiable: ${updated.isNegotiable ? 'Yes' : 'No'}).`,
                };
            }
            if (args.basePrice !== undefined && (!Number.isFinite(Number(args.basePrice)) || Number(args.basePrice) < 0)) {
                throw new Error('basePrice must be a non-negative number.');
            }
            if (args.maxDiscountCap !== undefined && (!Number.isFinite(Number(args.maxDiscountCap)) || Number(args.maxDiscountCap) < 0 || Number(args.maxDiscountCap) > 60)) {
                throw new Error('maxDiscountCap must be between 0 and 60%.');
            }
            if (args.minFloorPrice !== undefined && (!Number.isFinite(Number(args.minFloorPrice)) || Number(args.minFloorPrice) < 0)) {
                throw new Error('minFloorPrice must be a non-negative number.');
            }
            // Create new product draft
            const created = await prisma.product.create({
                data: {
                    merchantId,
                    title: args.title,
                    description: args.description,
                    type: args.type,
                    category: args.category,
                    basePrice: args.basePrice,
                    content: args.content || null,
                    isPublished: args.isPublished ?? false,
                    isNegotiable: args.isNegotiable ?? true,
                    maxDiscountCap: args.maxDiscountCap !== undefined ? Number(args.maxDiscountCap) : null,
                    minFloorPrice: args.minFloorPrice !== undefined ? Number(args.minFloorPrice) : null,
                },
            });
            return {
                success: true,
                product: created,
                message: `Created product "${created.title}" (Status: ${created.isPublished ? 'Published' : 'Private Draft'}, Negotiable: ${created.isNegotiable ? 'Yes' : 'No'}).`,
            };
        }
        case 'createDiscountRule': {
            const pct = Number(args.percentage);
            if (!Number.isFinite(pct) || pct <= 0 || pct > 100) {
                throw new Error('Discount percentage must be between 1 and 100.');
            }
            let validUntil;
            if (args.durationDays !== undefined) {
                const days = Number(args.durationDays);
                if (!Number.isFinite(days) || days <= 0) {
                    throw new Error('durationDays must be positive.');
                }
                validUntil = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
            }
            if (args.scope === 'SINGLE_PRODUCT') {
                if (!args.productId) {
                    throw new Error('productId is required for SINGLE_PRODUCT discount.');
                }
                const ownedProduct = await prisma.product.findFirst({
                    where: { id: args.productId, merchantId },
                    select: { id: true },
                });
                if (!ownedProduct) {
                    throw new Error('Product not found or not owned by you.');
                }
            }
            if (args.scope === 'GROUP_CATEGORY' && !args.category) {
                throw new Error('category is required for GROUP_CATEGORY discount.');
            }
            const discount = await prisma.discount.create({
                data: {
                    merchantId,
                    title: args.title,
                    percentage: pct,
                    scope: args.scope,
                    productId: args.scope === 'SINGLE_PRODUCT' ? args.productId : null,
                    category: args.category || null,
                    validUntil: validUntil || null,
                    isActive: true,
                },
            });
            return {
                success: true,
                discount,
                message: `Applied ${pct}% discount (${args.title}) on scope: ${args.scope}.`,
            };
        }
        case 'configureNegotiationPolicy': {
            const data = {};
            if (args.maxDiscountCap !== undefined) {
                const cap = Number(args.maxDiscountCap);
                if (!Number.isFinite(cap) || cap < 0 || cap > 60) {
                    throw new Error('maxDiscountCap must be between 0 and 60%.');
                }
                data.maxDiscountCap = cap;
            }
            if (args.negotiationStrategy !== undefined) {
                const strat = String(args.negotiationStrategy).toUpperCase();
                if (!['FIRM', 'BALANCED', 'GENEROUS'].includes(strat)) {
                    throw new Error('negotiationStrategy must be FIRM, BALANCED, or GENEROUS.');
                }
                data.negotiationStrategy = strat;
            }
            if (args.customRulesNote)
                data.policy = String(args.customRulesNote).slice(0, 1000);
            const updated = await prisma.merchantProfile.update({
                where: { id: merchantId },
                data,
            });
            return {
                success: true,
                maxDiscountCap: updated.maxDiscountCap ? Number(updated.maxDiscountCap) : 15,
                negotiationStrategy: updated.negotiationStrategy,
                message: `Confidential negotiation rules updated: Max discount cap set to ${updated.maxDiscountCap}%, Posture: ${updated.negotiationStrategy}. These parameters are strictly confidential and will never be revealed to buyer agents.`,
            };
        }
        case 'listMyProducts': {
            const where = { merchantId };
            if (args.onlyPublished)
                where.isPublished = true;
            const products = await prisma.product.findMany({
                where,
                include: {
                    discounts: { where: { isActive: true } },
                    _count: { select: { orderItems: true } },
                },
                orderBy: { createdAt: 'desc' },
            });
            return {
                count: products.length,
                products: products.map((p) => ({
                    id: p.id,
                    title: p.title,
                    type: p.type,
                    category: p.category,
                    basePrice: Number(p.basePrice),
                    isPublished: p.isPublished,
                    salesCount: p._count.orderItems,
                    hasContent: Boolean(p.content),
                })),
            };
        }
        default:
            throw new Error(`Unknown merchant tool: ${toolName}`);
    }
}
