import { Product } from '@/types';
import { BackendOffer } from '@/types/offer';

export interface ResolvedProductPricing {
  hasDiscount: boolean;
  discountPercentage: number;
  finalPrice: number;
  originalPrice?: number;
  savingsAmount: number;
  offerName?: string;
}

/**
 * Checks if an offer is currently active based on status flags and date window.
 */
export function isOfferActive(offer: BackendOffer, now: Date = new Date()): boolean {
  if (!offer.is_active) return false;
  if (offer.starts_at && new Date(offer.starts_at) > now) return false;
  if (offer.ends_at && new Date(offer.ends_at) < now) return false;
  return true;
}

/**
 * Resolves the active percentage offer for a given product.
 * Exact Priority: SUBCATEGORY > INDIVIDUAL PRODUCT.
 * A subcategory promotion overrides individual product promotions.
 */
export function resolveActiveOfferForProduct(
  product: Product,
  activeOffers: BackendOffer[]
): { offer: BackendOffer; discountPercentage: number } | null {
  const percentageOffers = (activeOffers || []).filter(
    (o) =>
      isOfferActive(o) &&
      (o.offer_type === 'PERCENTAGE' || (o as any).type === 'PERCENTAGE')
  );

  const productIdStr = String(product.id);
  const subcategoryIdsStr = (product.subcategoryIds || []).map(String);

  // 1. Priority 1: Subcategory-specific targets (Highest Priority)
  if (subcategoryIdsStr.length > 0) {
    const subcatMatches: { offer: BackendOffer; discountPercentage: number }[] = [];
    for (const offer of percentageOffers) {
      if (offer.target_type && offer.target_type !== 'SUBCATEGORIES') continue;
      const rawSubcats = offer.offer_subcategories || offer.subcategories || [];
      const matchedSub = rawSubcats.find((s: any) =>
        subcategoryIdsStr.includes(String(s.subcategory_id))
      );
      if (matchedSub) {
        const targetPct =
          matchedSub.discount_percentage !== undefined &&
          matchedSub.discount_percentage !== null &&
          matchedSub.discount_percentage !== ''
            ? Number(matchedSub.discount_percentage)
            : Number(offer.percentage || 0);
        if (targetPct > 0) {
          subcatMatches.push({ offer, discountPercentage: Math.round(targetPct) });
        }
      }
    }
    if (subcatMatches.length > 0) {
      // If multiple active promotions target the same subcategory, use the highest valid discount percentage
      subcatMatches.sort((a, b) => b.discountPercentage - a.discountPercentage);
      return subcatMatches[0];
    }
  }

  // 2. Priority 2: Product-specific targets (Applies only when no active subcategory promotion exists)
  const productMatches: { offer: BackendOffer; discountPercentage: number }[] = [];
  for (const offer of percentageOffers) {
    if (offer.target_type && offer.target_type !== 'PRODUCTS') continue;
    const rawTargets = offer.offer_products || offer.products || [];
    const matchedTarget = rawTargets.find(
      (t: any) => String(t.product_id) === productIdStr || String(t.id) === productIdStr
    );
    if (matchedTarget) {
      const targetPct =
        matchedTarget.discount_percentage !== undefined &&
        matchedTarget.discount_percentage !== null &&
        matchedTarget.discount_percentage !== ''
          ? Number(matchedTarget.discount_percentage)
          : Number(offer.percentage || 0);
      if (targetPct > 0) {
        productMatches.push({ offer, discountPercentage: Math.round(targetPct) });
      }
    }
  }
  if (productMatches.length > 0) {
    // If multiple active individual promotions target the same product, use the highest valid discount percentage
    productMatches.sort((a, b) => b.discountPercentage - a.discountPercentage);
    return productMatches[0];
  }

  return null;
}

/**
 * Calculates comprehensive pricing for a product, combining server-computed discounts
 * with fallback active offers. Always respects server-provided originalPrice and discountPercentage.
 */
export function calculateProductPricing(
  product: Product,
  activeOffers: BackendOffer[] = []
): ResolvedProductPricing {
  const basePrice = Number(product.price) || 0;
  const directOriginalPrice =
    product.originalPrice !== undefined && product.originalPrice !== null
      ? Number(product.originalPrice)
      : undefined;

  // 1. Direct discount data on product itself (API returned discounted price + originalPrice)
  if (directOriginalPrice && directOriginalPrice > basePrice) {
    const pct =
      product.discountPercentage && product.discountPercentage > 0
        ? Math.round(product.discountPercentage)
        : Math.round(((directOriginalPrice - basePrice) / directOriginalPrice) * 100);
    const savings = directOriginalPrice - basePrice;
    const resolvedOffer = resolveActiveOfferForProduct(product, activeOffers);

    return {
      hasDiscount: true,
      discountPercentage: pct,
      finalPrice: basePrice,
      originalPrice: directOriginalPrice,
      savingsAmount: savings,
      offerName: resolvedOffer?.offer.name_ar || resolvedOffer?.offer.name,
    };
  }

  // 2. Direct discount data on product sizes
  const discountedSize = (product.sizes || []).find(
    (s) => s.originalPrice && s.price && s.originalPrice > s.price
  );
  if (discountedSize && discountedSize.originalPrice && discountedSize.price) {
    const sizeOrig = Number(discountedSize.originalPrice);
    const sizePrice = Number(discountedSize.price);
    const pct =
      discountedSize.discountPercentage && discountedSize.discountPercentage > 0
        ? Math.round(discountedSize.discountPercentage)
        : Math.round(((sizeOrig - sizePrice) / sizeOrig) * 100);
    const savings = sizeOrig - sizePrice;
    const resolvedOffer = resolveActiveOfferForProduct(product, activeOffers);

    return {
      hasDiscount: true,
      discountPercentage: pct,
      finalPrice: basePrice || sizePrice,
      originalPrice: directOriginalPrice || sizeOrig,
      savingsAmount: savings,
      offerName: resolvedOffer?.offer.name_ar || resolvedOffer?.offer.name,
    };
  }

  // 3. Fall back to active backend offers
  const resolvedOffer = resolveActiveOfferForProduct(product, activeOffers);
  if (resolvedOffer && resolvedOffer.discountPercentage > 0 && basePrice > 0) {
    const pct = resolvedOffer.discountPercentage;
    const discountedPrice = Math.max(0, Math.round(basePrice * (1 - pct / 100)));
    const savings = basePrice - discountedPrice;

    return {
      hasDiscount: true,
      discountPercentage: pct,
      finalPrice: discountedPrice,
      originalPrice: basePrice,
      savingsAmount: savings,
      offerName: resolvedOffer.offer.name_ar || resolvedOffer.offer.name,
    };
  }

  return {
    hasDiscount: false,
    discountPercentage: 0,
    finalPrice: basePrice,
    originalPrice: undefined,
    savingsAmount: 0,
  };
}
