'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Layers,
  Package,
  Percent,
  ShoppingBag,
  Sparkles,
  Tag,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { useToccoStore } from '@/lib/store';
import { useLanguage } from '@/lib/context/LanguageContext';
import { offerService } from '@/lib/api/services/offerService';
import { normalizeApiError } from '@/lib/api/errors';
import { BackendOffer } from '@/types/offer';
import { Product } from '@/types';
import { ProductCardImage } from '@/components/ProductCardImage';
import SafeImage from '@/components/SafeImage';
import {
  formatOfferBusinessDate,
  isOfferActive,
  resolveActiveBundles,
  resolveOfferDetailProducts,
  OfferDetailProductEntry,
} from '@/lib/offerUtils';

interface OfferDetailViewProps {
  offerId?: string | null;
}

export default function OfferDetailView({ offerId: propOfferId }: OfferDetailViewProps) {
  const {
    selectedOfferId,
    offers,
    products,
    categories,
    subcategories,
    isCatalogLoading,
    navigateTo,
    addToCart,
  } = useToccoStore();
  const { t, isRtl, getName } = useLanguage();

  const effectiveOfferId = propOfferId ?? selectedOfferId;
  const numericOfferId = Number(effectiveOfferId);
  const isValidOfferId = Number.isInteger(numericOfferId) && numericOfferId > 0;

  const storeMatchedOffer = useMemo(
    () =>
      isValidOfferId
        ? (offers || []).find((o) => Number(o.id) === numericOfferId) || null
        : null,
    [offers, isValidOfferId, numericOfferId]
  );

  const [fetchedOffer, setFetchedOffer] = useState<BackendOffer | null>(null);
  const [settledOfferId, setSettledOfferId] = useState<number | null>(null);
  const [offerErrorState, setOfferErrorState] = useState<{
    offerId: number;
    message: string;
  } | null>(null);
  const [selectedSizeByProduct, setSelectedSizeByProduct] = useState<Record<string, string>>({});
  const [isAddingBundle, setIsAddingBundle] = useState(false);
  const [cartFeedbackError, setCartFeedbackError] = useState<string | null>(null);

  const isLoadingOffer = isValidOfferId && settledOfferId !== numericOfferId;
  const offerFetchError =
    offerErrorState && offerErrorState.offerId === numericOfferId ? offerErrorState.message : null;

  useEffect(() => {
    if (!isValidOfferId) {
      return;
    }

    let cancelled = false;
    offerService
      .getOffer(numericOfferId)
      .then((fresh) => {
        if (cancelled) return;
        setFetchedOffer(fresh);
        setOfferErrorState((prev) => (prev?.offerId === numericOfferId ? null : prev));
      })
      .catch((err) => {
        if (cancelled) return;
        setOfferErrorState({
          offerId: numericOfferId,
          message:
            normalizeApiError(err).message ||
            t(
              'العرض المطلوب غير متاح أو قد انتهت صلاحيته.',
              'The requested promotion is unavailable or has expired.'
            ),
        });
      })
      .finally(() => {
        if (!cancelled) {
          setSettledOfferId(numericOfferId);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isValidOfferId, numericOfferId, t]);

  const resolvedOffer = useMemo(() => {
    if (fetchedOffer && Number(fetchedOffer.id) === numericOfferId) return fetchedOffer;
    return storeMatchedOffer;
  }, [fetchedOffer, storeMatchedOffer, numericOfferId]);

  const isCurrentlyEligible = useMemo(
    () => Boolean(resolvedOffer && isOfferActive(resolvedOffer)),
    [resolvedOffer]
  );

  const percentageItems = useMemo<OfferDetailProductEntry[]>(() => {
    if (!resolvedOffer || !isCurrentlyEligible || resolvedOffer.offer_type !== 'PERCENTAGE') {
      return [];
    }
    return resolveOfferDetailProducts(resolvedOffer, products || []);
  }, [resolvedOffer, isCurrentlyEligible, products]);

  const bundleDetail = useMemo(() => {
    if (!resolvedOffer || !isCurrentlyEligible || resolvedOffer.offer_type !== 'BUNDLE') {
      return null;
    }
    const activeCatalog = (products || []).filter(
      (p) => p.isPublished !== false && !(p as any).deleted_at
    );
    return resolveActiveBundles([resolvedOffer], activeCatalog)[0] ?? null;
  }, [resolvedOffer, isCurrentlyEligible, products]);

  const getCategoryLabel = (product: Product): string => {
    if (product.subcategoryIds && product.subcategoryIds.length > 0) {
      const sub = subcategories.find((s) => String(s.id) === String(product.subcategoryIds[0]));
      if (sub) return getName(sub);
    }
    if (product.categoryId) {
      const cat = categories.find((c) => String(c.id) === String(product.categoryId));
      if (cat) return getName(cat);
    }
    return t('عالم السجاد', 'Alamelsgad');
  };

  const formatEgpPrice = (amount: number) => {
    const formatted = amount.toLocaleString('en-US');
    return isRtl ? `${formatted} ج.م` : `LE ${formatted} EGP`;
  };

  const handleRetryOffer = () => {
    if (!isValidOfferId) return;
    setSettledOfferId(null);
    setOfferErrorState(null);
    offerService
      .getOffer(numericOfferId)
      .then((fresh) => {
        setFetchedOffer(fresh);
        setOfferErrorState(null);
      })
      .catch((err) => {
        setOfferErrorState({
          offerId: numericOfferId,
          message:
            normalizeApiError(err).message ||
            t(
              'العرض المطلوب غير متاح أو قد انتهت صلاحيته.',
              'The requested promotion is unavailable or has expired.'
            ),
        });
      })
      .finally(() => setSettledOfferId(numericOfferId));
  };

  const handleAddPercentageItem = async (
    entry: OfferDetailProductEntry,
    chosenSizeId?: string
  ) => {
    const { product, targetedSizeIds, effectivePercentage } = entry;
    setCartFeedbackError(null);

    if (product.isArawal) {
      navigateTo('product', { productId: product.id });
      return;
    }

    const availableSizes =
      targetedSizeIds && targetedSizeIds.length > 0 && product.sizes
        ? product.sizes.filter((s) => targetedSizeIds.includes(String(s.id)))
        : product.sizes || [];

    const chosenSize =
      availableSizes.find((s) => String(s.id) === String(chosenSizeId)) || availableSizes[0];
    const baseSizeOrig = chosenSize
      ? Number(chosenSize.originalPrice ?? chosenSize.price ?? entry.baseOriginalPrice)
      : entry.baseOriginalPrice;
    const finalUnitPrice =
      baseSizeOrig > 0
        ? Math.max(0, Math.round(baseSizeOrig * (1 - effectivePercentage / 100)))
        : entry.discountedPrice;

    try {
      await addToCart({
        productId: product.id,
        cartItemType: 'product',
        productName: getName(product),
        productImage: product.images?.[0] || '',
        unitPrice: finalUnitPrice,
        selectedFinish: product.finishes?.[0] || 'MATTE',
        selectedColor: product.colors?.[0],
        selectedSize: chosenSize,
        quantity: 1,
      });
    } catch (err: any) {
      setCartFeedbackError(
        normalizeApiError(err).message || t('تعذر إضافة المنتج للسلة.', 'Unable to add item to bag.')
      );
    }
  };

  const handleAddBundle = async () => {
    if (!bundleDetail || isAddingBundle) return;
    setCartFeedbackError(null);
    setIsAddingBundle(true);
    try {
      await addToCart({
        productId: String(bundleDetail.offer.id),
        cartItemType: 'bundle',
        isBundle: true,
        bundleOfferId: bundleDetail.offer.id,
        productName: getName(bundleDetail.offer),
        productImage: bundleDetail.items[0]?.product.images?.[0] || '',
        unitPrice: bundleDetail.bundlePrice,
        selectedFinish: 'MATTE',
        quantity: 1,
      });
    } catch (err: any) {
      setCartFeedbackError(
        normalizeApiError(err).message || t('تعذر إضافة الباقة للسلة.', 'Unable to add bundle to bag.')
      );
    } finally {
      setIsAddingBundle(false);
    }
  };

  // Loading state
  if (isValidOfferId && (isLoadingOffer || isCatalogLoading) && !resolvedOffer) {
    return (
      <div dir={isRtl ? 'rtl' : 'ltr'} className="pt-14 sm:pt-20 min-h-screen bg-[#FAF7F2]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8 animate-pulse">
          <div className="h-4 bg-[#EAE3D8] rounded w-48" />
          <div className="h-44 bg-[#EFE9DF] rounded-3xl" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="bg-white rounded-2xl border border-[#EAE3D8] overflow-hidden">
                <div className="aspect-[4/3] bg-[#EFE9DF]" />
                <div className="p-4 space-y-2.5">
                  <div className="h-3 bg-[#EAE3D8] rounded w-1/3" />
                  <div className="h-4 bg-[#EAE3D8] rounded w-3/4" />
                  <div className="h-9 bg-[#EAE3D8] rounded-xl mt-2" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Invalid, Missing, Disabled, Scheduled, or Expired promotion state
  if (!isValidOfferId || !resolvedOffer || !isCurrentlyEligible || offerFetchError) {
    return (
      <div dir={isRtl ? 'rtl' : 'ltr'} className="pt-14 sm:pt-20 min-h-screen bg-[#FAF7F2] py-12 sm:py-20 px-4">
        <div className="max-w-lg mx-auto bg-white rounded-3xl border border-[#EAE3D8] p-8 sm:p-10 text-center space-y-4 shadow-xs">
          <div className="w-14 h-14 rounded-full bg-[#FFF6F6] text-[#B91C1C] flex items-center justify-center mx-auto">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#241710]">
            {t('هذا العرض غير متاح حالياً', 'This Promotion Is Unavailable')}
          </h1>
          <p className="text-xs sm:text-sm text-[#6F5D4F] leading-relaxed">
            {offerFetchError ||
              t(
                'قد يكون العرض قد انتهى أو تم إيقافه من الإدارة، أو أن الرابط غير صحيح.',
                'This offer may have expired, been disabled, or the URL does not match an active promotion.'
              )}
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigateTo('offers')}
              className="px-5 py-2.5 rounded-xl bg-[#241710] hover:bg-[#3D291D] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
            >
              {t('عرض جميع العروض المتاحة', 'Browse Active Offers')}
            </button>
            <button
              type="button"
              onClick={() => navigateTo('shop')}
              className="px-5 py-2.5 rounded-xl border border-[#EAE3D8] hover:border-[#241710] text-[#241710] text-xs sm:text-sm font-bold transition-colors cursor-pointer"
            >
              {t('تصفح الكتالوج', 'Shop Catalog')}
            </button>
            {isValidOfferId && offerFetchError && (
              <button
                type="button"
                onClick={handleRetryOffer}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FAF5EB] text-[#94622D] text-xs font-bold hover:bg-[#F2E8D7] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t('إعادة المحاولة', 'Retry')}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const startsFormatted = formatOfferBusinessDate(resolvedOffer.starts_at, isRtl ? 'ar-EG' : 'en-US');
  const endsFormatted = formatOfferBusinessDate(resolvedOffer.ends_at, isRtl ? 'ar-EG' : 'en-US');
  const isBundle = resolvedOffer.offer_type === 'BUNDLE';
  const mainPct = Math.round(Number(resolvedOffer.percentage || 0));

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="pt-14 sm:pt-20 min-h-screen bg-[#FAF7F2]">
      {/* Promotion Hero Header & Breadcrumbs */}
      <section className="bg-gradient-to-br from-[#241710] via-[#342117] to-[#1D120C] text-[#FAF5EB] border-b border-[#3D291D]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
          {/* Breadcrumbs */}
          <nav aria-label="Breadcrumbs" className="flex flex-wrap items-center gap-2 text-xs text-[#D6C7B6]">
            <button
              type="button"
              onClick={() => navigateTo('home')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {t('الرئيسية', 'Home')}
            </button>
            <span>/</span>
            <button
              type="button"
              onClick={() => navigateTo('offers')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {t('العروض', 'Offers')}
            </button>
            <span>/</span>
            <span className="text-[#EED8BE] font-semibold">{getName(resolvedOffer)}</span>
          </nav>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#94622D] text-white text-xs font-bold">
                  {isBundle ? <Layers className="w-3.5 h-3.5" /> : <Percent className="w-3.5 h-3.5" />}
                  <span>
                    {isBundle
                      ? t('باقة بسعر ثابت', 'Fixed-Price Bundle')
                      : mainPct > 0
                      ? t(`خصم ${mainPct}%`, `${mainPct}% Discount`)
                      : t('خصم نسبة مئوية', 'Percentage Discount')}
                  </span>
                </span>
                {endsFormatted && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[#EED8BE] text-xs font-medium">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>
                      {startsFormatted
                        ? t(`من ${startsFormatted} حتى ${endsFormatted}`, `${startsFormatted} – ${endsFormatted}`)
                        : t(`ساري حتى ${endsFormatted}`, `Valid until ${endsFormatted}`)}
                    </span>
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-4xl font-normal tracking-tight text-white">
                {getName(resolvedOffer)}
              </h1>

              <p className="text-xs sm:text-sm text-[#D6C7B6] leading-relaxed">
                {isBundle
                  ? t(
                      'عرض باقة بسعر إجمالي ثابت ومخفض يضم المنتجات المحددة أدناه معاً.',
                      'A curated fixed-price bundle combining the dedicated products listed below.'
                    )
                  : t(
                      `عرض خصم حصري مطبق فقط على المنتجات (${percentageItems.length}) المرتبطة بهذا العرض في المتجر.`,
                      `Exclusive markdown applied exclusively to the ${percentageItems.length} eligible products included in this offer.`
                    )}
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigateTo('offers')}
              className="inline-flex items-center gap-2 self-start lg:self-end px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-[#FAF5EB] text-xs sm:text-sm font-semibold transition-colors cursor-pointer shrink-0"
            >
              {isRtl ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
              <span>{t('العودة لجميع العروض', 'Back to All Offers')}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
        {cartFeedbackError && (
          <div className="p-4 rounded-2xl bg-[#FFF6F6] border border-[#F5C2C2] text-[#B91C1C] text-xs sm:text-sm font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{cartFeedbackError}</span>
          </div>
        )}

        {/* Fixed-Price Bundle View */}
        {isBundle && bundleDetail && (
          <div className="space-y-8">
            {/* Bundle Pricing Summary Banner */}
            <div className="bg-white rounded-3xl border border-[#E5DACD] p-5 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-xs">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#94622D]">
                  <Sparkles className="w-4 h-4" />
                  <span>{t('ملخص توفير الباقة', 'Bundle Value Summary')}</span>
                </div>
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="text-3xl sm:text-4xl font-extrabold text-[#94622D]">
                    {formatEgpPrice(bundleDetail.bundlePrice)}
                  </span>
                  {bundleDetail.originalTotal > bundleDetail.bundlePrice && (
                    <span className="text-base sm:text-lg text-[#8A796B] line-through">
                      {formatEgpPrice(bundleDetail.originalTotal)}
                    </span>
                  )}
                  {bundleDetail.savingsPercentage > 0 && (
                    <span className="px-3 py-1 rounded-full bg-[#94622D]/10 text-[#94622D] text-xs font-bold">
                      {t(`وفّر ${bundleDetail.savingsPercentage}%`, `Save ${bundleDetail.savingsPercentage}%`)}
                    </span>
                  )}
                </div>
                {bundleDetail.savingsAmount > 0 && (
                  <p className="text-xs sm:text-sm font-semibold text-[#3A704D] flex items-center gap-1.5">
                    <Check className="w-4 h-4" />
                    <span>
                      {t(
                        `توفر إجمالاً ${formatEgpPrice(bundleDetail.savingsAmount)} مقارنة بشراء القطع منفردة`,
                        `Save ${formatEgpPrice(bundleDetail.savingsAmount)} compared to buying items separately`
                      )}
                    </span>
                  </p>
                )}
              </div>

              <button
                type="button"
                disabled={isAddingBundle}
                onClick={handleAddBundle}
                className="w-full lg:w-auto px-7 py-3.5 rounded-2xl bg-[#241710] hover:bg-[#94622D] text-white text-sm font-bold flex items-center justify-center gap-2 transition-all shadow-sm disabled:opacity-60 touch-manipulation min-h-[48px] cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 text-[#EED8BE]" />
                <span>
                  {isAddingBundle
                    ? t('جاري الإضافة...', 'Adding Bundle...')
                    : t('أضف الباقة كاملة للسلة', 'Add Full Bundle to Bag')}
                </span>
              </button>
            </div>

            {/* Included Bundle Items */}
            <div className="space-y-4">
              <h2 className="text-lg sm:text-xl font-bold text-[#241710]">
                {t(`القطع المشمولة داخل الباقة (${bundleDetail.items.length})`, `Products Included in This Bundle (${bundleDetail.items.length})`)}
              </h2>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
                {bundleDetail.items.map((line, idx) => (
                  <article
                    key={`bundle-line-${line.product.id}-${line.sizeId ?? idx}`}
                    onClick={() => navigateTo('product', { productId: line.product.id })}
                    className="group bg-white rounded-2xl border border-[#EAE3D8] hover:border-[#94622D] hover:shadow-lg transition-all duration-300 overflow-hidden flex flex-col cursor-pointer"
                  >
                    <div className="relative w-full overflow-hidden bg-[#F7F5F0]">
                      {line.product.images?.[0] ? (
                        <ProductCardImage src={line.product.images[0]} alt={getName(line.product)} />
                      ) : (
                        <div className="w-full aspect-[4/3] flex items-center justify-center">
                          <Package className="w-8 h-8 text-[#8A796B]" />
                        </div>
                      )}
                      <div className="absolute top-2.5 start-2.5 bg-[#241710] text-[#EED8BE] text-[10px] sm:text-xs font-bold px-2.5 py-0.5 rounded-full">
                        {t(`الكمية: ${line.quantity}`, `Qty: ${line.quantity}`)}
                      </div>
                    </div>

                    <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between">
                      <div>
                        <span className="text-[10px] sm:text-[11px] text-[#8A796B] uppercase tracking-wider block font-medium">
                          {getCategoryLabel(line.product)}
                        </span>
                        <h3 className="text-xs sm:text-sm md:text-base font-bold text-[#1C1A19] group-hover:text-[#94622D] transition-colors line-clamp-1 mt-0.5">
                          {getName(line.product)}
                        </h3>
                        {line.sizeLabel && (
                          <p className="text-[11px] text-[#6F5D4F] mt-1 font-mono">{line.sizeLabel}</p>
                        )}
                        {line.product.isArawal && (
                          <p className="text-[11px] text-[#94622D] mt-1 font-semibold">
                            {t('أروال بالمتر', 'Roll by Meter')}
                          </p>
                        )}
                      </div>

                      {line.unitOriginalPrice > 0 && (
                        <div className="mt-3 pt-2 border-t border-[#F2ECE1] flex items-baseline justify-between gap-2 text-xs">
                          <span className="text-[#8A796B]">{t('السعر الفردي المعتاد:', 'Regular unit price:')}</span>
                          <span className="font-bold text-[#241710]">
                            {formatEgpPrice(line.unitOriginalPrice)}
                          </span>
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Bundle Empty / Missing Catalog Items Fallback */}
        {isBundle && !bundleDetail && (
          <div className="bg-white rounded-3xl border border-[#EAE3D8] p-10 text-center space-y-3">
            <SafeImage src="" alt="" width={1} height={1} className="hidden" />
            <p className="text-sm font-bold text-[#241710]">
              {t('جاري مطابقة مكونات الباقة من الكتالوج...', 'Resolving bundle items from catalog...')}
            </p>
          </div>
        )}

        {/* Percentage Offer Products Grid */}
        {!isBundle && percentageItems.length === 0 && (
          <div className="bg-white rounded-3xl border border-[#EAE3D8] p-10 text-center space-y-3">
            <Tag className="w-8 h-8 text-[#94622D] mx-auto" />
            <h2 className="text-base sm:text-lg font-bold text-[#241710]">
              {t('لا توجد منتجات متاحة حالياً ضمن هذا العرض', 'No Active Products Currently Linked to This Promotion')}
            </h2>
            <button
              type="button"
              onClick={() => navigateTo('offers')}
              className="px-5 py-2.5 rounded-xl bg-[#241710] text-white text-xs font-bold cursor-pointer"
            >
              {t('تصفح عروض أخرى', 'Explore Other Offers')}
            </button>
          </div>
        )}

        {!isBundle && percentageItems.length > 0 && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg sm:text-xl font-bold text-[#241710]">
                {t(`المنتجات المشمولة في العرض (${percentageItems.length})`, `Products in This Promotion (${percentageItems.length})`)}
              </h2>
              <span className="text-xs text-[#6F5D4F]">
                {t('تظهر هنا المنتجات المرتبطة بهذا العرض فقط', 'Showing strictly items belonging to this promotion')}
              </span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
              {percentageItems.map((entry) => {
                const { product, effectivePercentage, targetedSizeIds } = entry;
                const eligibleSizes =
                  targetedSizeIds && targetedSizeIds.length > 0 && product.sizes
                    ? product.sizes.filter((s) => targetedSizeIds.includes(String(s.id)))
                    : product.sizes || [];
                const activeSizeId =
                  selectedSizeByProduct[product.id] || eligibleSizes[0]?.id;
                const activeSize = eligibleSizes.find(
                  (s) => String(s.id) === String(activeSizeId)
                );

                const baseOrig = activeSize
                  ? Number(activeSize.originalPrice ?? activeSize.price ?? entry.baseOriginalPrice)
                  : entry.baseOriginalPrice;
                const finalPrice =
                  baseOrig > 0
                    ? Math.max(0, Math.round(baseOrig * (1 - effectivePercentage / 100)))
                    : entry.discountedPrice;
                const savings = baseOrig > finalPrice ? baseOrig - finalPrice : entry.savingsAmount;

                return (
                  <article
                    key={`offer-product-${resolvedOffer.id}-${product.id}`}
                    onClick={() => navigateTo('product', { productId: product.id })}
                    className="group flex flex-col bg-white rounded-2xl overflow-hidden border border-[#EAE3D8] hover:border-[#94622D] hover:shadow-lg transition-all duration-300 cursor-pointer"
                  >
                    <div className="relative w-full overflow-hidden bg-[#F7F5F0] rounded-t-2xl">
                      <ProductCardImage src={product.images?.[0]} alt={getName(product)} />
                      <div className="absolute top-2.5 start-2.5 bg-[#94622D] text-white text-[10px] sm:text-xs font-bold px-2.5 py-0.5 rounded-full shadow-xs flex items-center gap-1 select-none z-10">
                        <span>-{effectivePercentage}%</span>
                        <span className="text-[9px] font-normal">{t('خصم', 'OFF')}</span>
                      </div>
                    </div>

                    <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <span className="text-[10px] sm:text-[11px] text-[#8A796B] uppercase tracking-wider block font-medium">
                          {getCategoryLabel(product)}
                        </span>
                        <h3 className="text-xs sm:text-sm md:text-base font-bold text-[#1C1A19] group-hover:text-[#94622D] transition-colors line-clamp-1 leading-snug">
                          {getName(product)}
                        </h3>

                        {/* Eligible Sizes Selector */}
                        {!product.isArawal && eligibleSizes.length > 0 && (
                          <div
                            className="flex flex-wrap gap-1 pt-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {eligibleSizes.slice(0, 4).map((sz) => {
                              const isChosen = String(sz.id) === String(activeSize?.id);
                              return (
                                <button
                                  key={sz.id}
                                  type="button"
                                  onClick={() =>
                                    setSelectedSizeByProduct((prev) => ({
                                      ...prev,
                                      [product.id]: String(sz.id),
                                    }))
                                  }
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-mono border transition-colors cursor-pointer ${
                                    isChosen
                                      ? 'bg-[#241710] text-white border-[#241710]'
                                      : 'bg-[#FAF8F5] text-[#5C4A3E] border-[#EAE3D8] hover:border-[#94622D]'
                                  }`}
                                >
                                  {sz.width && sz.length ? `${sz.width}×${sz.length}` : sz.name}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <div className="pt-2 border-t border-[#F2ECE1]">
                          <div className="flex items-baseline gap-2 flex-wrap">
                            <span className="text-sm sm:text-base md:text-lg font-bold text-[#94622D]">
                              {formatEgpPrice(finalPrice)}
                            </span>
                            {baseOrig > finalPrice && (
                              <span className="text-xs text-[#8A796B] line-through">
                                {formatEgpPrice(baseOrig)}
                              </span>
                            )}
                          </div>
                          {savings > 0 && (
                            <span className="inline-block mt-1 bg-[#94622D]/10 text-[#94622D] text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded">
                              {t(`وفّر ${formatEgpPrice(savings)}`, `Save ${formatEgpPrice(savings)}`)}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAddPercentageItem(entry, activeSize?.id);
                        }}
                        className="w-full py-2 px-3 sm:py-2.5 sm:px-4 bg-[#241710] hover:bg-[#94622D] text-white text-xs sm:text-sm font-semibold transition-all duration-200 rounded-xl touch-manipulation min-h-[40px] flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5 text-[#EED8BE]" />
                        <span>
                          {product.isArawal
                            ? t('تحديد الطول والشراء', 'Configure Length')
                            : t('أضف للسلة', 'Add to Bag')}
                        </span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
