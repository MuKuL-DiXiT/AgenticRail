import { prisma } from '../lib/prisma.js';
import { calculateProductPrice } from '../services/discount.service.js';
const VALID_PRODUCT_TYPES = new Set(['EBOOK', 'COURSE', 'TOOL', 'OTHER']);
const IS_PRODUCTION = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
export async function getMarketplaceProducts(req, res) {
    try {
        const { category, type, query, maxPrice, merchantId } = req.query;
        const where = { isPublished: true }; // STRICT: only published products
        if (merchantId)
            where.merchantId = String(merchantId);
        if (type) {
            const upperType = String(type).toUpperCase();
            if (!VALID_PRODUCT_TYPES.has(upperType)) {
                return res.status(400).json({ error: 'Invalid product type filter.' });
            }
            where.type = upperType;
        }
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
                isNegotiable: p.isNegotiable !== false, // Public flag indicating agent negotiation is supported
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
                isNegotiable: product.isNegotiable !== false,
                // Exclude full private content until purchased
            },
        });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
}
/**
 * Merchant's own catalog (including drafts, published status, sales metrics, and active discounts)
 */
export async function getMerchantInventory(req, res) {
    try {
        const merchantId = req.user?.merchantProfileId;
        if (!merchantId) {
            return res.status(403).json({ error: 'Merchant profile required' });
        }
        const products = await prisma.product.findMany({
            where: { merchantId },
            include: {
                merchant: { select: { id: true, storeName: true, bio: true } },
                discounts: { where: { isActive: true } },
                _count: { select: { orderItems: true } },
            },
            orderBy: { createdAt: 'desc' },
        });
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
                isPublished: p.isPublished,
                isNegotiable: p.isNegotiable,
                maxDiscountCap: p.maxDiscountCap !== null ? Number(p.maxDiscountCap) : null,
                minFloorPrice: p.minFloorPrice !== null ? Number(p.minFloorPrice) : null,
                content: p.content,
                salesCount: p._count.orderItems,
                hasContent: Boolean(p.content),
                createdAt: p.createdAt,
            };
        }));
        return res.json({ count: augmented.length, products: augmented });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
}
/**
 * Direct Creator Product Creation endpoint (bypasses LLM token ceilings for huge manuscripts)
 */
export async function createMerchantProductDirect(req, res) {
    try {
        const merchantId = req.user?.merchantProfileId;
        if (!merchantId) {
            return res.status(403).json({ error: 'Creator profile required' });
        }
        const { title, description, basePrice, category, type, content, isPublished, isNegotiable, maxDiscountCap, minFloorPrice, } = req.body;
        if (!title || !String(title).trim()) {
            return res.status(400).json({ error: 'Title is required' });
        }
        const parsedBasePrice = basePrice !== undefined ? Number(basePrice) : 499;
        if (!Number.isFinite(parsedBasePrice) || parsedBasePrice < 0) {
            return res.status(400).json({ error: 'basePrice must be a non-negative number.' });
        }
        const parsedType = type ? String(type).toUpperCase() : 'EBOOK';
        if (!VALID_PRODUCT_TYPES.has(parsedType)) {
            return res.status(400).json({ error: 'Invalid product type.' });
        }
        const parsedMaxCap = maxDiscountCap !== undefined && maxDiscountCap !== null && maxDiscountCap !== ''
            ? Number(maxDiscountCap)
            : null;
        if (parsedMaxCap !== null && (!Number.isFinite(parsedMaxCap) || parsedMaxCap < 0 || parsedMaxCap > 60)) {
            return res.status(400).json({ error: 'maxDiscountCap must be between 0 and 60%.' });
        }
        const parsedMinFloor = minFloorPrice !== undefined && minFloorPrice !== null && minFloorPrice !== ''
            ? Number(minFloorPrice)
            : null;
        if (parsedMinFloor !== null && (!Number.isFinite(parsedMinFloor) || parsedMinFloor < 0)) {
            return res.status(400).json({ error: 'minFloorPrice must be a non-negative number.' });
        }
        const product = await prisma.product.create({
            data: {
                merchantId,
                title: String(title).trim().slice(0, 200),
                description: description ? String(description).trim().slice(0, 2000) : 'Digital publication',
                basePrice: parsedBasePrice,
                category: category ? String(category).trim().slice(0, 100) : 'General',
                type: parsedType,
                content: content || null,
                isPublished: Boolean(isPublished),
                isNegotiable: isNegotiable !== undefined ? Boolean(isNegotiable) : true,
                maxDiscountCap: parsedMaxCap,
                minFloorPrice: parsedMinFloor,
            },
        });
        const pricing = await calculateProductPrice(product.id, product.merchantId);
        return res.json({
            success: true,
            message: `Publication "${product.title}" created successfully.`,
            product: {
                ...product,
                originalPrice: pricing.originalPrice,
                discountPercentage: pricing.discountPercentage,
                discountAmount: pricing.discountAmount,
                finalPrice: pricing.finalPrice,
                appliedDiscountTitle: pricing.appliedDiscountTitle,
            },
        });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
}
/**
 * Get full merchant product by ID (including full raw markdown content)
 */
export async function getMerchantProductById(req, res) {
    try {
        const merchantId = req.user?.merchantProfileId;
        const { id } = req.params;
        const product = await prisma.product.findFirst({
            where: { id, merchantId },
            include: {
                discounts: { where: { isActive: true } },
                _count: { select: { orderItems: true } },
            },
        });
        if (!product) {
            return res.status(404).json({ error: 'Product not found or not owned by you.' });
        }
        const pricing = await calculateProductPrice(product.id, product.merchantId);
        return res.json({
            product: {
                id: product.id,
                title: product.title,
                description: product.description,
                type: product.type,
                category: product.category,
                originalPrice: pricing.originalPrice,
                discountPercentage: pricing.discountPercentage,
                discountAmount: pricing.discountAmount,
                finalPrice: pricing.finalPrice,
                appliedDiscountTitle: pricing.appliedDiscountTitle,
                isPublished: product.isPublished,
                isNegotiable: product.isNegotiable,
                maxDiscountCap: product.maxDiscountCap !== null ? Number(product.maxDiscountCap) : null,
                minFloorPrice: product.minFloorPrice !== null ? Number(product.minFloorPrice) : null,
                content: product.content,
                salesCount: product._count.orderItems,
                createdAt: product.createdAt,
                updatedAt: product.updatedAt,
            },
        });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
}
/**
 * Update merchant product directly (title, description, price, category, type, content, isPublished, negotiation caps)
 */
export async function updateMerchantProduct(req, res) {
    try {
        const merchantId = req.user?.merchantProfileId;
        const { id } = req.params;
        const { title, description, basePrice, category, type, content, isPublished, isNegotiable, maxDiscountCap, minFloorPrice, } = req.body;
        const existing = await prisma.product.findFirst({
            where: { id, merchantId },
        });
        if (!existing) {
            return res.status(404).json({ error: 'Product not found or not owned by you.' });
        }
        if (basePrice !== undefined && (!Number.isFinite(Number(basePrice)) || Number(basePrice) < 0)) {
            return res.status(400).json({ error: 'basePrice must be a non-negative number.' });
        }
        if (type !== undefined && !VALID_PRODUCT_TYPES.has(String(type).toUpperCase())) {
            return res.status(400).json({ error: 'Invalid product type.' });
        }
        if (maxDiscountCap !== undefined &&
            maxDiscountCap !== null &&
            maxDiscountCap !== '' &&
            (!Number.isFinite(Number(maxDiscountCap)) || Number(maxDiscountCap) < 0 || Number(maxDiscountCap) > 60)) {
            return res.status(400).json({ error: 'maxDiscountCap must be between 0 and 60%.' });
        }
        if (minFloorPrice !== undefined &&
            minFloorPrice !== null &&
            minFloorPrice !== '' &&
            (!Number.isFinite(Number(minFloorPrice)) || Number(minFloorPrice) < 0)) {
            return res.status(400).json({ error: 'minFloorPrice must be a non-negative number.' });
        }
        const updated = await prisma.product.update({
            where: { id },
            data: {
                ...(title !== undefined ? { title: String(title).trim().slice(0, 200) } : {}),
                ...(description !== undefined ? { description: String(description).trim().slice(0, 2000) } : {}),
                ...(basePrice !== undefined ? { basePrice: Number(basePrice) } : {}),
                ...(category !== undefined ? { category: String(category).trim().slice(0, 100) } : {}),
                ...(type !== undefined ? { type: String(type).toUpperCase() } : {}),
                ...(content !== undefined ? { content } : {}),
                ...(isPublished !== undefined ? { isPublished: Boolean(isPublished) } : {}),
                ...(isNegotiable !== undefined ? { isNegotiable: Boolean(isNegotiable) } : {}),
                ...(maxDiscountCap !== undefined ? { maxDiscountCap: maxDiscountCap === null || maxDiscountCap === '' ? null : Number(maxDiscountCap) } : {}),
                ...(minFloorPrice !== undefined ? { minFloorPrice: minFloorPrice === null || minFloorPrice === '' ? null : Number(minFloorPrice) } : {}),
            },
        });
        const pricing = await calculateProductPrice(updated.id, updated.merchantId);
        return res.json({
            success: true,
            message: `Product "${updated.title}" updated successfully.`,
            product: {
                ...updated,
                originalPrice: pricing.originalPrice,
                discountPercentage: pricing.discountPercentage,
                discountAmount: pricing.discountAmount,
                finalPrice: pricing.finalPrice,
                appliedDiscountTitle: pricing.appliedDiscountTitle,
            },
        });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
}
/**
 * Delete merchant product
 */
export async function deleteMerchantProduct(req, res) {
    try {
        const merchantId = req.user?.merchantProfileId;
        const { id } = req.params;
        const existing = await prisma.product.findFirst({
            where: { id, merchantId },
        });
        if (!existing) {
            return res.status(404).json({ error: 'Product not found or not owned by you.' });
        }
        // Clean relations: userAccess, orderItem, discount
        await prisma.userAccess.deleteMany({ where: { productId: id } });
        await prisma.orderItem.deleteMany({ where: { productId: id } });
        await prisma.discount.deleteMany({ where: { productId: id } });
        await prisma.product.delete({ where: { id } });
        return res.json({ success: true, message: `Product "${existing.title}" deleted.` });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
}
