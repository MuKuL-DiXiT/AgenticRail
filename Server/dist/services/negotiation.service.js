import { prisma } from '../lib/prisma.js';
import crypto from 'crypto';
/**
 * Bilateral AI Negotiation Engine
 *
 * Rules:
 * 1. Zero Information Leakage: Creator floor & buyer budget ceilings remain strictly confidential.
 * 2. Deterministic protocol convergence:
 *    - Buyer Agent starts at initial opening bid based on buyer strategy.
 *    - Creator Agent evaluates against private floor and creator concession rules.
 *    - Gap is progressively closed according to concession rates until agreement or stalemate.
 */
export class NegotiationEngine {
    /**
     * Start or advance a bilateral negotiation session
     */
    static async runBilateralNegotiation(params) {
        const { buyerUserId, productId } = params;
        const buyer = await prisma.buyerProfile.findUnique({
            where: { userId: buyerUserId },
        });
        if (!buyer)
            throw new Error('Buyer profile not found.');
        const product = await prisma.product.findUnique({
            where: { id: productId },
            include: {
                merchant: true,
            },
        });
        if (!product)
            throw new Error('Product not found.');
        if (!product.isPublished)
            throw new Error('Cannot negotiate on unpublished draft products.');
        if (product.isNegotiable === false)
            throw new Error('This publication has direct fixed pricing and is not open to negotiation.');
        // 1. Resolve Creator Confidential Constraints (NEVER LEAKED)
        const basePrice = Number(product.basePrice);
        const creator = product.merchant;
        // Creator maximum allowable discount cap % (Item override takes precedence, else store default, fallback 15%)
        const creatorMaxDiscountCap = product.maxDiscountCap !== null && product.maxDiscountCap !== undefined
            ? Number(product.maxDiscountCap)
            : (creator.maxDiscountCap ? Number(creator.maxDiscountCap) : 15);
        // Creator confidential absolute floor price in INR
        const computedFloorFromCap = Math.round(basePrice * (1 - creatorMaxDiscountCap / 100));
        const creatorConfidentialFloor = product.minFloorPrice !== null && product.minFloorPrice !== undefined
            ? Math.max(Number(product.minFloorPrice), computedFloorFromCap)
            : computedFloorFromCap;
        const creatorStrategy = (product.maxDiscountCap ? 'BALANCED' : (creator.negotiationStrategy || 'BALANCED')).toUpperCase(); // FIRM | BALANCED | GENEROUS
        // 2. Resolve Buyer Constraints (NEVER LEAKED)
        const buyerStrategy = (buyer.negotiationStrategy || 'BALANCED').toUpperCase(); // AGGRESSIVE | BALANCED | PRAGMATIC
        const rawTargetDiscount = params.buyerTargetDiscount ?? (buyer.targetDiscountPercent ? Number(buyer.targetDiscountPercent) : 15);
        const buyerTargetDiscount = Number.isFinite(rawTargetDiscount)
            ? Math.min(50, Math.max(0, rawTargetDiscount))
            : 15;
        const rawMaxBudget = params.buyerMaxBudget ?? (buyer.budgetMax ? Number(buyer.budgetMax) : basePrice);
        const buyerMaxBudget = Number.isFinite(rawMaxBudget) && rawMaxBudget >= 0
            ? rawMaxBudget
            : basePrice;
        // Concession step parameters
        // Creator concession step factor: FIRM = 0.3, BALANCED = 0.5, GENEROUS = 0.75
        const creatorConcessionFactor = creatorStrategy === 'FIRM' ? 0.3 : creatorStrategy === 'GENEROUS' ? 0.75 : 0.5;
        // Buyer opening discount: AGGRESSIVE = target + 5%, BALANCED = target, PRAGMATIC = max(target - 5%, 5%)
        const buyerOpeningDiscountPercent = buyerStrategy === 'AGGRESSIVE'
            ? Math.min(buyerTargetDiscount + 5, 25)
            : buyerStrategy === 'PRAGMATIC'
                ? Math.max(buyerTargetDiscount - 5, 5)
                : buyerTargetDiscount;
        let buyerCurrentOffer = Math.round(basePrice * (1 - buyerOpeningDiscountPercent / 100));
        // Ensure buyer doesn't offer above budget
        if (buyerCurrentOffer > buyerMaxBudget) {
            buyerCurrentOffer = buyerMaxBudget;
        }
        const transcript = [];
        let roundsCount = 0;
        let agreementReached = false;
        let finalAgreedPrice = null;
        let creatorLastCounter = basePrice;
        // Simulation loop up to 4 bilateral exchange rounds
        for (let round = 1; round <= 4; round++) {
            roundsCount = round;
            // ---- STEP A: BUYER AGENT PROPOSAL ----
            if (round === 1) {
                transcript.push({
                    round,
                    speaker: 'BUYER_AGENT',
                    action: 'OFFER',
                    price: buyerCurrentOffer,
                    message: `PROTOCOL INITIALIZED // Opening purchase bid dispatched at ₹${buyerCurrentOffer} (${Math.round((1 - buyerCurrentOffer / basePrice) * 100)}% concession from asking price ₹${basePrice}).`,
                    timestamp: new Date().toISOString(),
                });
            }
            else {
                // Buyer steps towards creator's last counter
                const gap = creatorLastCounter - buyerCurrentOffer;
                const buyerConcessionFactor = buyerStrategy === 'AGGRESSIVE' ? 0.35 : buyerStrategy === 'PRAGMATIC' ? 0.7 : 0.5;
                const buyerStep = Math.max(25, Math.round(gap * buyerConcessionFactor));
                buyerCurrentOffer = Math.min(buyerCurrentOffer + buyerStep, buyerMaxBudget, creatorLastCounter);
                transcript.push({
                    round,
                    speaker: 'BUYER_AGENT',
                    action: 'COUNTER',
                    price: buyerCurrentOffer,
                    message: `COUNTER OFFER // Revised buyer bid at ₹${buyerCurrentOffer}. Narrowing price spread.`,
                    timestamp: new Date().toISOString(),
                });
            }
            // Check if buyer offer satisfies creator without counter
            if (buyerCurrentOffer >= creatorLastCounter) {
                agreementReached = true;
                finalAgreedPrice = creatorLastCounter;
                transcript.push({
                    round,
                    speaker: 'CREATOR_AGENT',
                    action: 'AGREE',
                    price: finalAgreedPrice,
                    message: `PROTOCOL CONVERGED // Bid ₹${finalAgreedPrice} accepted. Settlement locked.`,
                    timestamp: new Date().toISOString(),
                });
                break;
            }
            // ---- STEP B: CREATOR AGENT EVALUATION & COUNTER ----
            // Check if buyer's current offer is acceptable to creator:
            // Accept if buyerCurrentOffer >= creatorConfidentialFloor AND (spread <= 3% of basePrice OR round >= 3)
            const currentSpread = creatorLastCounter - buyerCurrentOffer;
            const spreadRatio = currentSpread / basePrice;
            if (buyerCurrentOffer >= creatorConfidentialFloor && (spreadRatio <= 0.035 || round === 4)) {
                agreementReached = true;
                finalAgreedPrice = buyerCurrentOffer;
                transcript.push({
                    round,
                    speaker: 'CREATOR_AGENT',
                    action: 'AGREE',
                    price: finalAgreedPrice,
                    message: `OFFER ACCEPTED // Creator agent confirms terms at ₹${finalAgreedPrice} (${Math.round((1 - finalAgreedPrice / basePrice) * 100)}% concession). Handshake protocol sealed.`,
                    timestamp: new Date().toISOString(),
                });
                break;
            }
            // If buyer offer is below confidential floor, or spread is still wide:
            // Creator calculates counter proposal without dipping below creatorConfidentialFloor
            const remainingCreatorMargin = creatorLastCounter - creatorConfidentialFloor;
            if (remainingCreatorMargin <= 10 && buyerCurrentOffer < creatorConfidentialFloor) {
                // Creator cannot concede further without breaching confidential floor
                // Hold firm at creatorConfidentialFloor
                creatorLastCounter = creatorConfidentialFloor;
            }
            else {
                const creatorStep = Math.max(30, Math.round((creatorLastCounter - Math.max(buyerCurrentOffer, creatorConfidentialFloor)) * creatorConcessionFactor));
                creatorLastCounter = Math.max(creatorConfidentialFloor, creatorLastCounter - creatorStep);
            }
            // Check if after creator counter, they match
            if (creatorLastCounter <= buyerCurrentOffer) {
                agreementReached = true;
                finalAgreedPrice = Math.max(buyerCurrentOffer, creatorConfidentialFloor);
                transcript.push({
                    round,
                    speaker: 'CREATOR_AGENT',
                    action: 'AGREE',
                    price: finalAgreedPrice,
                    message: `PROTOCOL CONVERGED // Counter proposal accepted at ₹${finalAgreedPrice}. Term sheet agreed.`,
                    timestamp: new Date().toISOString(),
                });
                break;
            }
            // Creator emits counter offer
            const creatorDiscountPercent = Math.round((1 - creatorLastCounter / basePrice) * 100);
            transcript.push({
                round,
                speaker: 'CREATOR_AGENT',
                action: 'COUNTER',
                price: creatorLastCounter,
                message: `COUNTER OFFER // Creator policy counter at ₹${creatorLastCounter} (${creatorDiscountPercent > 0 ? `${creatorDiscountPercent}% courtesy concession` : 'at asking base'}).`,
                timestamp: new Date().toISOString(),
            });
            // If round 4 reached and no convergence
            if (round === 4) {
                if (buyerCurrentOffer >= creatorConfidentialFloor) {
                    // Close deal at midpoint
                    finalAgreedPrice = Math.round((buyerCurrentOffer + creatorLastCounter) / 2);
                    agreementReached = true;
                    transcript.push({
                        round,
                        speaker: 'CREATOR_AGENT',
                        action: 'AGREE',
                        price: finalAgreedPrice,
                        message: `FINAL COMPROMISE // Agents agreed on mutual settlement price of ₹${finalAgreedPrice}.`,
                        timestamp: new Date().toISOString(),
                    });
                }
                else {
                    // Deadlock / Stalemate - no price leak!
                    transcript.push({
                        round,
                        speaker: 'CREATOR_AGENT',
                        action: 'STALEMATE',
                        price: creatorLastCounter,
                        message: `STALEMATE // Mutual parameters could not be reconciled within policy boundaries. Transaction session expired without agreement.`,
                        timestamp: new Date().toISOString(),
                    });
                }
            }
        }
        const discountPercentage = agreementReached && finalAgreedPrice !== null
            ? Math.round((1 - finalAgreedPrice / basePrice) * 100)
            : null;
        const agreementToken = agreementReached
            ? `agr_${crypto.randomBytes(16).toString('hex')}`
            : null;
        const expiresAt = agreementReached
            ? new Date(Date.now() + 2 * 60 * 60 * 1000) // 2 hours validity
            : new Date(Date.now() + 15 * 60 * 1000);
        // Save session in database
        const session = await prisma.negotiationSession.create({
            data: {
                productId: product.id,
                buyerId: buyer.id,
                merchantId: product.merchantId,
                status: agreementReached ? 'AGREED' : 'STALEMATE',
                initialAskingPrice: basePrice,
                buyerTargetPrice: buyerCurrentOffer,
                finalAgreedPrice: finalAgreedPrice,
                discountPercentage: discountPercentage,
                roundsCount,
                transcript: transcript,
                agreementToken,
                expiresAt,
            },
        });
        return {
            sessionId: session.id,
            productId: product.id,
            productTitle: product.title,
            basePrice,
            status: session.status,
            finalAgreedPrice,
            discountPercentage,
            agreementToken,
            roundsCount,
            transcript,
            expiresAt: expiresAt.toISOString(),
        };
    }
    /**
     * Validate an agreement token for checkout
     */
    static async validateAgreementToken(token, buyerUserId, productId) {
        const session = await prisma.negotiationSession.findUnique({
            where: { agreementToken: token },
            include: {
                buyer: true,
                product: true,
            },
        });
        if (!session) {
            throw new Error('Invalid or unverified negotiation agreement token.');
        }
        if (session.buyer.userId !== buyerUserId) {
            throw new Error('Agreement token belongs to a different buyer account.');
        }
        if (session.productId !== productId) {
            throw new Error('Agreement token is for a different product.');
        }
        if (session.status !== 'AGREED') {
            throw new Error('Negotiation session did not reach an agreed settlement.');
        }
        if (session.expiresAt < new Date()) {
            throw new Error('Negotiation agreement token has expired. Please re-negotiate.');
        }
        return session;
    }
}
