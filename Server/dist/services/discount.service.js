import { prisma } from '../lib/prisma.js';
/**
 * Deterministic pricing and discount calculation engine.
 * Evaluates active single-product, category-group, and store-wide discounts.
 * Chooses the most advantageous discount for the buyer.
 */
export async function calculateProductPrice(productId, merchantId) {
    const product = await prisma.product.findUnique({
        where: { id: productId },
        include: {
            discounts: {
                where: {
                    isActive: true,
                    validFrom: { lte: new Date() },
                    OR: [
                        { validUntil: null },
                        { validUntil: { gte: new Date() } },
                    ],
                },
            },
        },
    });
    if (!product) {
        throw new Error(`Product with ID '${productId}' not found`);
    }
    const originalPrice = Number(product.basePrice);
    // Fetch all active merchant discounts that could apply to this product:
    // 1. Single product discount
    // 2. Category group discount matching product.category
    // 3. Store-wide discount
    const applicableDiscounts = await prisma.discount.findMany({
        where: {
            merchantId: product.merchantId,
            isActive: true,
            validFrom: { lte: new Date() },
            OR: [
                { validUntil: null },
                { validUntil: { gte: new Date() } },
            ],
            AND: [
                {
                    OR: [
                        { scope: 'SINGLE_PRODUCT', productId: product.id },
                        { scope: 'GROUP_CATEGORY', category: product.category },
                        { scope: 'STORE_WIDE' },
                    ],
                },
            ],
        },
        orderBy: {
            percentage: 'desc', // Top discount first
        },
    });
    if (applicableDiscounts.length === 0) {
        return {
            originalPrice,
            discountPercentage: 0,
            discountAmount: 0,
            finalPrice: originalPrice,
        };
    }
    // Best active discount
    const bestDiscount = applicableDiscounts[0];
    const discountPercentage = Number(bestDiscount.percentage);
    const discountAmount = Math.round((originalPrice * (discountPercentage / 100)) * 100) / 100;
    const finalPrice = Math.max(0, Math.round((originalPrice - discountAmount) * 100) / 100);
    return {
        originalPrice,
        discountPercentage,
        discountAmount,
        finalPrice,
        appliedDiscountId: bestDiscount.id,
        appliedDiscountTitle: bestDiscount.title,
    };
}
