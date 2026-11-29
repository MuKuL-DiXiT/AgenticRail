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
                },
                required: ['title', 'description', 'type', 'category', 'basePrice'],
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
        case 'createOrUpdateProduct': {
            if (args.productId) {
                // Update existing - verify ownership
                const existing = await prisma.product.findFirst({
                    where: { id: args.productId, merchantId },
                });
                if (!existing) {
                    throw new Error('Product not found or not owned by you.');
                }
                const updated = await prisma.product.update({
                    where: { id: args.productId },
                    data: {
                        title: args.title ?? existing.title,
                        description: args.description ?? existing.description,
                        type: args.type ?? existing.type,
                        category: args.category ?? existing.category,
                        basePrice: args.basePrice ?? existing.basePrice,
                        content: args.content ?? existing.content,
                        isPublished: args.isPublished ?? existing.isPublished,
                    },
                });
                return { success: true, product: updated, message: 'Product updated successfully.' };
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
                },
            });
            return {
                success: true,
                product: created,
                message: `Created product "${created.title}" (Status: ${created.isPublished ? 'Published' : 'Private Draft'}).`,
            };
        }
        case 'createDiscountRule': {
            if (args.percentage <= 0 || args.percentage > 100) {
                throw new Error('Discount percentage must be between 1 and 100.');
            }
            let validUntil;
            if (args.durationDays) {
                validUntil = new Date(Date.now() + args.durationDays * 24 * 60 * 60 * 1000);
            }
            if (args.scope === 'SINGLE_PRODUCT' && !args.productId) {
                throw new Error('productId is required for SINGLE_PRODUCT discount.');
            }
            if (args.scope === 'GROUP_CATEGORY' && !args.category) {
                throw new Error('category is required for GROUP_CATEGORY discount.');
            }
            const discount = await prisma.discount.create({
                data: {
                    merchantId,
                    title: args.title,
                    percentage: args.percentage,
                    scope: args.scope,
                    productId: args.productId || null,
                    category: args.category || null,
                    validUntil: validUntil || null,
                    isActive: true,
                },
            });
            return {
                success: true,
                discount,
                message: `Applied ${args.percentage}% discount (${args.title}) on scope: ${args.scope}.`,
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
