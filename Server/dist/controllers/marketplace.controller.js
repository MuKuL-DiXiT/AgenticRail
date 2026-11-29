import { prisma } from '../lib/prisma.js';
import { calculateProductPrice } from '../services/discount.service.js';
export async function getMarketplaceProducts(req, res) {
    try {
        const { category, type, query, maxPrice } = req.query;
        const where = { isPublished: true }; // STRICT: only published products
        if (type)
            where.type = type;
        if (category)
            where.category = { contains: String(category), mode: 'insensitive' };
        if (query) {
            where.OR = [
                { title: { contains: String(query), mode: 'insensitive' } },
                { description: { contains: String(query), mode: 'insensitive' } },
            ];
        }
        const products = await prisma.product.findMany({
            where,
            include: {
                merchant: { select: { id: true, storeName: true, bio: true } },
            },
            orderBy: { createdAt: 'desc' },
            take: 50,
        });
        // Augment with real-time dynamic discounts
        const augmented = await Promise.all(products.map(async (p) => {
            const pricing = await calculateProductPrice(p.id, p.merchantId);
            return {
                id: p.id,
                title: p.title,
                description: p.description,
                type: p.type,
                category: p.category,
                merchant: p.merchant,
                originalPrice: pricing.originalPrice,
                discountPercentage: pricing.discountPercentage,
                discountAmount: pricing.discountAmount,
                finalPrice: pricing.finalPrice,
                appliedDiscountTitle: pricing.appliedDiscountTitle,
                createdAt: p.createdAt,
            };
        }));
        const filtered = maxPrice
            ? augmented.filter((p) => p.finalPrice <= Number(maxPrice))
            : augmented;
        return res.json({ count: filtered.length, products: filtered });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
}
export async function getProductDetails(req, res) {
    try {
        const id = req.params.id;
        const product = await prisma.product.findUnique({
            where: { id },
            include: {
                merchant: { select: { id: true, storeName: true, bio: true } },
            },
        });
        if (!product || !product.isPublished) {
            return res.status(404).json({ error: 'Product not found or not published' });
        }
        const pricing = await calculateProductPrice(product.id, product.merchantId);
        return res.json({
            product: {
                id: product.id,
                title: product.title,
                description: product.description,
                type: product.type,
                category: product.category,
                merchant: product.merchant,
                originalPrice: pricing.originalPrice,
                discountPercentage: pricing.discountPercentage,
                discountAmount: pricing.discountAmount,
                finalPrice: pricing.finalPrice,
                appliedDiscountTitle: pricing.appliedDiscountTitle,
                // Exclude full private content until purchased
            },
        });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
}
