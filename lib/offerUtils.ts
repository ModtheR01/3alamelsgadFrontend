import { Product } from '@/types';
import { BackendOffer } from '@/types/offer';

export const BUSINESS_TIME_ZONE = 'Africa/Cairo';
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export type OfferScheduleStatus = 'ACTIVE' | 'SCHEDULED' | 'EXPIRED' | 'DISABLED';

export interface ResolvedProductPricing {
  hasDiscount: boolean;
  discountPercentage: number;
  finalPrice: number;
  originalPrice?: number;
  savingsAmount: number;
  offerName?: string;
  endsAt?: string | null;
}

export interface ResolvedBundleLineItem {
  product: Product;
  sizeId: number | null;
  sizeLabel?: string;
  quantity: number;
  unitOriginalPrice: number;
}

export interface ResolvedBundleOffer {
  offer: BackendOffer;
  items: ResolvedBundleLineItem[];
  originalTotal: number;
  bundlePrice: number;
  savingsAmount: number;
  savingsPercentage: number;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

/**
 * Resolves the UTC offset (e.g. "+02:00" or "+03:00" during Egypt DST) for a calendar date in Africa/Cairo.
 */
export function getCairoOffsetString(dateStr: string): string {
  try {
    const probe = new Date(`${dateStr}T12:00:00Z`);
    if (Number.isNaN(probe.getTime())) return '+02:00';
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: BUSINESS_TIME_ZONE,
      timeZoneName: 'longOffset',
    }).formatToParts(probe);
    const tzName = parts.find((p) => p.type === 'timeZoneName')?.value || '';
    const match = tzName.match(/([+-])(\d{1,2})(?::(\d{2}))?/);
    if (match) {
      const sign = match[1];
      const hours = match[2].padStart(2, '0');
      const mins = (match[3] || '00').padStart(2, '0');
      return `${sign}${hours}:${mins}`;
    }
  } catch {
    // Fallback to standard Egypt offset
  }
  return '+02:00';
}

export function isValidDateOnlyString(value: string): boolean {
  const trimmed = value.trim();
  if (!DATE_ONLY_REGEX.test(trimmed)) return false;
  const [y, m, d] = trimmed.split('-').map(Number);
  return isValidCalendarDate(y, m, d);
}

/**
 * Converts a YYYY-MM-DD calendar date into the start-of-day ISO timestamp in Africa/Cairo (00:00:00).
 */
export function businessStartOfDayIso(dateStr: string): string | null {
  const trimmed = dateStr.trim();
  if (!isValidDateOnlyString(trimmed)) return null;
  const offset = getCairoOffsetString(trimmed);
  return `${trimmed}T00:00:00${offset}`;
}

/**
 * Converts a YYYY-MM-DD calendar date into the end-of-day ISO timestamp in Africa/Cairo (23:59:59.999)
 * so expiration dates remain valid throughout the entire selected calendar day.
 */
export function businessEndOfDayIso(dateStr: string): string | null {
  const trimmed = dateStr.trim();
  if (!isValidDateOnlyString(trimmed)) return null;
  const offset = getCairoOffsetString(trimmed);
  return `${trimmed}T23:59:59.999${offset}`;
}

/**
 * Formats an ISO timestamp or YYYY-MM-DD date into YYYY-MM-DD in Africa/Cairo for <input type="date">.
 */
export function toBusinessDateInput(value?: string | null): string {
  if (!value || typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (DATE_ONLY_REGEX.test(trimmed)) {
    return isValidDateOnlyString(trimmed) ? trimmed : '';
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return '';
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: BUSINESS_TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(parsed);
    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;
    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Fallback below
  }
  return trimmed.slice(0, 10);
}

/**
 * Returns today's YYYY-MM-DD string in the Africa/Cairo business timezone.
 */
export function getTodayBusinessDateInput(now: Date = new Date()): string {
  return toBusinessDateInput(now.toISOString());
}

/**
 * Formats an offer timestamp for UI display in the Africa/Cairo business timezone.
 */
export function formatOfferDate(value?: string | null, locale: string = 'ar-EG'): string {
  if (!value) return '';
  const dateOnly = DATE_ONLY_REGEX.test(value.trim());
  const parsed = dateOnly
    ? new Date(businessStartOfDayIso(value) || value)
    : new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleDateString(locale, {
    timeZone: BUSINESS_TIME_ZONE,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function parseOfferBoundary(
  value: string | null | undefined,
  boundary: 'start' | 'end'
): { valid: boolean; date: Date | null } {
  if (value === null || value === undefined || value.trim() === '') {
    return { valid: true, date: null };
  }
  const trimmed = value.trim();
  if (DATE_ONLY_REGEX.test(trimmed)) {
    const iso = boundary === 'end' ? businessEndOfDayIso(trimmed) : businessStartOfDayIso(trimmed);
    if (!iso) return { valid: false, date: null };
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? { valid: false, date: null } : { valid: true, date: d };
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return { valid: false, date: null };
  }
  return { valid: true, date: parsed };
}

/**
 * Computes the scheduling state of an offer independently from its manual toggle flag:
 * - DISABLED: manual toggle is off (`is_active === false`)
 * - SCHEDULED: manual toggle is on, but `starts_at` is in the future
 * - EXPIRED: `ends_at` is in the past (or dates are invalid)
 * - ACTIVE: manual toggle is on and current time is within [starts_at, ends_at]
 */
export function getOfferScheduleStatus(
  offer: BackendOffer,
  now: Date = new Date()
): OfferScheduleStatus {
  if (!offer || !offer.is_active) return 'DISABLED';

  const start = parseOfferBoundary(offer.starts_at, 'start');
  const end = parseOfferBoundary(offer.ends_at, 'end');
  if (!start.valid || !end.valid) return 'EXPIRED';

  const nowMs = now.getTime();
  if (start.date && start.date.getTime() > nowMs) return 'SCHEDULED';
  if (end.date && end.date.getTime() < nowMs) return 'EXPIRED';
  if (start.date && end.date && start.date.getTime() >= end.date.getTime()) return 'EXPIRED';

  return 'ACTIVE';
}

/**
 * Checks if an offer is currently active based on manual activation and valid date window.
 */
export function isOfferActive(offer: BackendOffer, now: Date = new Date()): boolean {
  return getOfferScheduleStatus(offer, now) === 'ACTIVE';
}

/**
 * Resolves the active percentage offer for a given product (optionally scoped to a specific size).
 * Exact Priority: SUBCATEGORY > INDIVIDUAL PRODUCT.
 * A subcategory promotion overrides individual product promotions.
 */
export function resolveActiveOfferForProduct(
  product: Product,
  activeOffers: BackendOffer[],
  sizeId?: string | number | null,
  now: Date = new Date()
): { offer: BackendOffer; discountPercentage: number } | null {
  const percentageOffers = (activeOffers || []).filter(
    (o) =>
      isOfferActive(o, now) &&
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
      subcatMatches.sort((a, b) => b.discountPercentage - a.discountPercentage);
      return subcatMatches[0];
    }
  }

  // 2. Priority 2: Product-specific targets (Applies only when no active subcategory promotion exists)
  const productMatches: { offer: BackendOffer; discountPercentage: number }[] = [];
  for (const offer of percentageOffers) {
    if (offer.target_type && offer.target_type !== 'PRODUCTS') continue;
    const rawTargets = offer.offer_products || offer.products || [];
    const matchingTargets = rawTargets.filter((t: any) => {
      const idMatches = String(t.product_id) === productIdStr || String(t.id) === productIdStr;
      if (!idMatches) return false;
      if (sizeId !== undefined && sizeId !== null) {
        return t.size_id === undefined || t.size_id === null || String(t.size_id) === String(sizeId);
      }
      return true;
    });
    for (const matchedTarget of matchingTargets) {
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
      endsAt: resolvedOffer?.offer.ends_at,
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
    const resolvedOffer = resolveActiveOfferForProduct(product, activeOffers, discountedSize.id);

    return {
      hasDiscount: true,
      discountPercentage: pct,
      finalPrice: sizePrice,
      originalPrice: sizeOrig,
      savingsAmount: savings,
      offerName: resolvedOffer?.offer.name_ar || resolvedOffer?.offer.name,
      endsAt: resolvedOffer?.offer.ends_at,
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
      endsAt: resolvedOffer.offer.ends_at,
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

/**
 * Resolves currently active Fixed-price Product Bundles (`offer_type === 'BUNDLE'`)
 * with their real product line items, original combined total, and savings.
 */
export function resolveActiveBundles(
  offers: BackendOffer[],
  products: Product[],
  now: Date = new Date()
): ResolvedBundleOffer[] {
  const activeBundles = (offers || []).filter(
    (o) => isOfferActive(o, now) && o.offer_type === 'BUNDLE'
  );

  const ordinaryProducts = (products || []).filter(
    (p) => !p.isArawal && p.isPublished !== false && !(p as any).deleted_at
  );
  const arwalProducts = (products || []).filter(
    (p) => Boolean(p.isArawal) && p.isPublished !== false && !(p as any).deleted_at
  );

  const resolved: ResolvedBundleOffer[] = [];

  for (const offer of activeBundles) {
    const bundlePrice = Number(offer.bundle_price);
    if (!Number.isFinite(bundlePrice) || bundlePrice <= 0) continue;

    const rawProdTargets = offer.offer_products || offer.products || [];
    const rawArwalTargets = offer.offer_arwals || [];
    if (rawProdTargets.length === 0 && rawArwalTargets.length === 0) continue;

    const items: ResolvedBundleLineItem[] = [];
    let missingProduct = false;

    for (const target of rawProdTargets) {
      const pIdStr = String(target.product_id);
      const matched = ordinaryProducts.find((p) => p.id === pIdStr);
      if (!matched) {
        missingProduct = true;
        break;
      }
      const targetSizeId = target.size_id !== undefined && target.size_id !== null ? Number(target.size_id) : null;
      const sizeObj = targetSizeId !== null
        ? matched.sizes?.find((s) => Number(s.id) === targetSizeId)
        : matched.sizes?.[0];

      const unitOriginalPrice = Number(
        sizeObj?.originalPrice ?? sizeObj?.price ?? matched.originalPrice ?? matched.price ?? 0
      );
      const qty = Math.max(1, Number(target.quantity) || 1);
      const sizeLabel = sizeObj
        ? sizeObj.width && sizeObj.length
          ? `${sizeObj.width} × ${sizeObj.length}`
          : sizeObj.name
        : target.size_name || undefined;

      items.push({
        product: matched,
        sizeId: targetSizeId,
        sizeLabel,
        quantity: qty,
        unitOriginalPrice,
      });
    }

    if (!missingProduct) {
      for (const aTarget of rawArwalTargets) {
        const aIdStr = String(aTarget.arwal_id);
        const matchedArwal = arwalProducts.find((p) => p.id === aIdStr);
        if (!matchedArwal) {
          missingProduct = true;
          break;
        }
        const unitOriginalPrice = Number(matchedArwal.arawalUnitPricePerMeter ?? matchedArwal.price ?? 0);
        const qty = Math.max(1, Number(aTarget.quantity) || 1);
        items.push({
          product: matchedArwal,
          sizeId: null,
          quantity: qty,
          unitOriginalPrice,
        });
      }
    }

    if (missingProduct || items.length === 0) continue;

    const originalTotal = items.reduce((sum, it) => sum + it.unitOriginalPrice * it.quantity, 0);
    const savingsAmount = originalTotal > bundlePrice ? Math.round(originalTotal - bundlePrice) : 0;
    const savingsPercentage =
      originalTotal > bundlePrice && originalTotal > 0
        ? Math.round(((originalTotal - bundlePrice) / originalTotal) * 100)
        : 0;

    resolved.push({
      offer,
      items,
      originalTotal,
      bundlePrice,
      savingsAmount,
      savingsPercentage,
    });
  }

  return resolved;
}

/**
 * Formats an offer boundary ISO timestamp or YYYY-MM-DD date into a human-friendly calendar date
 * in the Africa/Cairo business timezone.
 */
export function formatOfferBusinessDate(
  value?: string | null,
  locale: string = 'ar-EG'
): string | null {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const dateObj = DATE_ONLY_REGEX.test(trimmed)
    ? new Date(`${trimmed}T12:00:00Z`)
    : new Date(trimmed);
  if (Number.isNaN(dateObj.getTime())) return null;

  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone: BUSINESS_TIME_ZONE,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(dateObj);
  } catch {
    return toBusinessDateInput(trimmed) || null;
  }
}
