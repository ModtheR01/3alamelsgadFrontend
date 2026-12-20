'use client';

import React, { useRef, useMemo, useCallback, useState, useEffect } from 'react';
import { useToccoStore } from '@/lib/store';
import { useLanguage } from '@/lib/context/LanguageContext';
import { Product } from '@/types';
import { Tag, Sparkles, AlertCircle, RefreshCw, Layers, Package, Calendar, ShoppingBag, ArrowLeft, ArrowRight } from 'lucide-react';
import {
  calculateProductPricing,
  formatOfferBusinessDate,
  isOfferActive,
  resolveActiveBundles,
  ResolvedBundleOffer,
} from '@/lib/offerUtils';
import SafeImage from '@/components/SafeImage';

export interface DiscountedProductItem {
  product: Product;
  originalPrice: number;
  discountedPrice: number;
  discountPercentage: number;
  savingsAmount: number;
  offerName?: string;
  endsAt?: string | null;
}

import { ProductCardImage } from '@/components/ProductCardImage';

export function SpecialOffersSection() {
  const {
    products,
    categories,
    subcategories,
    offers,
    isOffersLoading,
    offersError,
    reloadOffers,
    isCatalogLoading,
    navigateTo,
    addToCart,
  } = useToccoStore();
  const { t, isRtl, getName } = useLanguage();
  const [addingBundleId, setAddingBundleId] = useState<number | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Mouse click-and-drag tracking refs (Desktop) — Identical to NewArrivalSection
  const isMouseDown = useRef(false);
  const isDragging = useRef(false);
  const startX = useRef(0);
  const scrollStartLeft = useRef(0);
  const dragDistance = useRef(0);

  // Filter active valid offers within valid time range
  const activeOffers = useMemo(() => {
    const now = new Date();
    return (offers || []).filter((o) => isOfferActive(o, now));
  }, [offers]);

  // Compute products that have verified real discounts
  const discountedProducts = useMemo<DiscountedProductItem[]>(() => {
    const activeProducts = (products || []).filter(
      (p) => p.isPublished !== false && !(p as any).deleted_at
    );

    const items: DiscountedProductItem[] = [];

    activeProducts.forEach((product) => {
      // 1. Direct discount data on product itself takes priority (product.originalPrice && product.originalPrice > product.price)
      // 2. Active backend percentage offer fallback (matchingOffer && matchingOffer.percentage)
      const pricing = calculateProductPricing(product, activeOffers);

      // Strictly include ONLY products with genuine discounts
      if (
        pricing.hasDiscount &&
        pricing.originalPrice &&
        pricing.originalPrice > pricing.finalPrice &&
        pricing.finalPrice > 0
      ) {
        items.push({
          product,
          originalPrice: pricing.originalPrice,
          discountedPrice: pricing.finalPrice,
          discountPercentage: pricing.discountPercentage,
          savingsAmount: pricing.savingsAmount,
          offerName: pricing.offerName,
          endsAt: pricing.endsAt,
        });
      }
    });

    // Sort by highest discount percentage first
    return items.sort((a, b) => b.discountPercentage - a.discountPercentage);
  }, [products, activeOffers]);

  const activeBundles = useMemo<ResolvedBundleOffer[]>(
    () => resolveActiveBundles(offers || [], products || []),
    [offers, products]
  );

  const handleAddBundle = async (bundle: ResolvedBundleOffer) => {
    setAddingBundleId(bundle.offer.id);
    try {
      await addToCart({
        productId: String(bundle.offer.id),
        cartItemType: 'bundle',
        isBundle: true,
        bundleOfferId: bundle.offer.id,
        productName: getName(bundle.offer),
        productImage: bundle.items[0]?.product.images?.[0] || '',
        unitPrice: bundle.bundlePrice,
        selectedFinish: 'MATTE',
        quantity: 1,
      });
    } finally {
      setAddingBundleId(null);
    }
  };

  // Resolve category / subcategory label
  const getCategoryLabel = useCallback(
    (product: Product): string => {
      if (product.subcategoryIds && product.subcategoryIds.length > 0) {
        const subId = product.subcategoryIds[0];
        const foundSub = subcategories.find((s) => String(s.id) === String(subId));
        if (foundSub) return getName(foundSub).toUpperCase();
      }
      if (product.categoryId) {
        const foundCat = categories.find((c) => String(c.id) === String(product.categoryId));
        if (foundCat) return getName(foundCat).toUpperCase();
      }
      return t('سجاد فاخر', 'FINE CARPET');
    },
    [categories, subcategories, getName, t]
  );

  // Smooth mouse drag interactions on desktop — Identical to NewArrivalSection
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!scrollContainerRef.current) return;
    isMouseDown.current = true;
    isDragging.current = false;
    startX.current = e.pageX - scrollContainerRef.current.offsetLeft;
    scrollStartLeft.current = scrollContainerRef.current.scrollLeft;
    dragDistance.current = 0;
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isMouseDown.current || !scrollContainerRef.current) return;
    e.preventDefault();
    const x = e.pageX - scrollContainerRef.current.offsetLeft;
    const walk = x - startX.current;
    dragDistance.current = Math.abs(walk);

    if (dragDistance.current > 6) {
      isDragging.current = true;
      scrollContainerRef.current.scrollLeft = scrollStartLeft.current - walk;
    }
  };

  const handleMouseUpOrLeave = () => {
    isMouseDown.current = false;
    setTimeout(() => {
      isDragging.current = false;
    }, 50);
  };

  const handleCardClick = (productId: string) => {
    if (isDragging.current) return;
    navigateTo('product', { productId });
  };

  // Format Egyptian currency
  const formatEgpPrice = (amount: number) => {
    const formatted = amount.toLocaleString('en-US');
    return isRtl ? `${formatted} ج.م` : `LE ${formatted} EGP`;
  };

  // Loading state
  const isLoading = isCatalogLoading || isOffersLoading;

  // If loading is complete and there are no real discounted products or active bundles, hide section smoothly
  if (!isLoading && discountedProducts.length === 0 && activeBundles.length === 0 && !offersError) {
    return null;
  }

  return (
    <section
      id="special-offers-section"
      aria-label="عروض وتخفيضات عالم السجاد"
      className="py-10 sm:py-14 bg-[#FAF7F2] border-b border-[#EAE3D8] overflow-hidden"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mb-6 sm:mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#94622D]/10 text-[#94622D] text-xs font-semibold mb-2 select-none">
              <Sparkles className="w-3.5 h-3.5 text-[#94622D]" />
              <span>{t('تخفيضات حصرية لفترة محدودة', 'Limited Time Exclusive Discounts')}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-normal text-[#1C1A19] tracking-tight">
              {t('عروض مميزة', 'Special Offers')}
            </h2>
            <p className="text-xs sm:text-sm text-[#8A796B] mt-1.5 max-w-xl">
              {t(
                'وفّر أكثر مع عروضنا الحالية وتخفيضات حقيقية على أرقى أنواع السجاد التركي والشرقي',
                'Save more with our active discounts and verified offers on fine Turkish & Oriental carpets'
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigateTo('offers')}
            className="inline-flex items-center gap-2 self-start sm:self-end px-4 py-2 rounded-xl border border-[#94622D]/30 hover:border-[#94622D] bg-white hover:bg-[#94622D]/5 text-[#94622D] text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer shadow-2xs"
          >
            <span>{t('عرض جميع العروض', 'View All Offers')}</span>
            {isRtl ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
          </button>
        </div>

        {/* Error State Banner with Arabic Retry Button */}
        {offersError && !isLoading && (
          <div className="p-4 sm:p-5 rounded-2xl bg-[#FFF6F6] border border-[#F5C2C2] text-right mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-[#B91C1C]">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <div>
                <p className="font-semibold text-sm">
                  {t('تعذر تحميل أحدث العروض من الخادم', 'Unable to load active offers from server')}
                </p>
                <p className="text-xs text-[#7F1D1D] mt-0.5">{offersError}</p>
              </div>
            </div>
            {reloadOffers && (
              <button
                type="button"
                onClick={() => reloadOffers()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#94622D] text-white text-xs font-semibold hover:bg-[#7D5225] transition-colors touch-manipulation cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t('إعادة المحاولة', 'Retry')}</span>
              </button>
            )}
          </div>
        )}

        {/* Carousel / Slider Track — Matches NewArrivalSection Carousel Behavior Exactly */}
        <div
          ref={scrollContainerRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUpOrLeave}
          onMouseLeave={handleMouseUpOrLeave}
          className="flex gap-4 sm:gap-6 overflow-x-auto scrollbar-none pb-4 select-none lg:cursor-grab lg:active:cursor-grabbing snap-x snap-proximity scroll-smooth"
          style={{
            WebkitOverflowScrolling: 'touch',
            touchAction: 'pan-x pan-y',
            overscrollBehaviorX: 'contain',
          }}
        >
          {isLoading && discountedProducts.length === 0
            ? // Skeleton loading cards
              Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={`offer-skeleton-${idx}`}
                  className="w-[195px] sm:w-[250px] md:w-[270px] lg:w-[280px] shrink-0 animate-pulse flex flex-col snap-start bg-white rounded-2xl border border-[#EAE3D8] overflow-hidden"
                >
                  <div className="w-full aspect-[4/3] bg-[#EFE9DF]" />
                  <div className="p-3 sm:p-4 space-y-2">
                    <div className="h-4 bg-[#EAE3D8] rounded w-3/4" />
                    <div className="h-3 bg-[#EAE3D8] rounded w-1/3" />
                    <div className="h-4 bg-[#EAE3D8] rounded w-1/2" />
                    <div className="h-10 bg-[#EAE3D8] rounded-xl mt-3" />
                  </div>
                </div>
              ))
            : discountedProducts.map((item) => {
                const { product, originalPrice, discountedPrice, discountPercentage, savingsAmount, offerName, endsAt } = item;
                const categoryLabel = getCategoryLabel(product);
                const primaryImage = product.images?.[0];
                const endsFormatted = formatOfferBusinessDate(endsAt, isRtl ? 'ar-EG' : 'en-US');

                return (
                  <article
                    key={`offer-card-${product.id}`}
                    onClick={() => handleCardClick(product.id)}
                    className="w-[195px] sm:w-[250px] md:w-[270px] lg:w-[280px] shrink-0 flex flex-col group cursor-pointer snap-start bg-white rounded-2xl border border-[#EAE3D8] hover:border-[#94622D] hover:shadow-md transition-all duration-300 overflow-hidden"
                  >
                    {/* Product Image Area — Pure Image, Zero Padding, Natural Height without Dead Space */}
                    <div className="relative w-full overflow-hidden bg-transparent rounded-t-2xl">
                      <ProductCardImage src={primaryImage} alt={getName(product)} />

                      {/* Floating Discount Badge */}
                      <div className="absolute top-2.5 start-2.5 bg-[#94622D] text-white text-[10px] sm:text-xs font-bold px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full shadow-xs flex items-center gap-1 select-none z-10">
                        <span>-{discountPercentage}%</span>
                        <span className="text-[9px] font-normal">{t('خصم', 'OFF')}</span>
                      </div>

                      {/* Floating Offer Title Pill if specific named offer */}
                      {offerName && (
                        <div className="absolute bottom-2.5 end-2.5 max-w-[85%] truncate bg-[#21160F]/85 text-[#FAF7F2] text-[9px] sm:text-[10px] font-medium px-2 py-0.5 rounded-md backdrop-blur-xs select-none z-10">
                          {offerName}
                        </div>
                      )}
                    </div>

                    {/* Product Information — Starts immediately at the bottom edge of the image */}
                    <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between bg-white">
                      <div>
                        {/* Subcategory / Collection Tag */}
                        <span className="text-[10px] sm:text-[11px] text-[#8A796B] uppercase tracking-wider block font-medium">
                          {categoryLabel}
                        </span>

                        {/* Title */}
                        <h3 className="text-xs sm:text-sm md:text-base font-normal text-[#1C1A19] group-hover:text-[#94622D] transition-colors line-clamp-1 leading-snug mt-0.5">
                          {getName(product)}
                        </h3>

                        {/* Validity Date / Product Format */}
                        {endsFormatted && (
                          <div className="mt-1 flex items-center gap-1 text-[10px] sm:text-[11px] text-[#8A796B]">
                            <Calendar className="w-3 h-3 text-[#94622D]" />
                            <span>{t(`ساري حتى ${endsFormatted}`, `Ends ${endsFormatted}`)}</span>
                          </div>
                        )}

                        {/* Pricing Details */}
                        <div className="mt-2.5 pt-2 border-t border-[#F2ECE1]">
                          <div className="flex items-baseline gap-2 flex-wrap">
                            <span className="text-sm sm:text-base md:text-lg font-bold text-[#94622D] leading-tight">
                              {formatEgpPrice(discountedPrice)}
                            </span>
                            <span className="text-xs text-[#8A796B] line-through leading-tight">
                              {formatEgpPrice(originalPrice)}
                            </span>
                          </div>

                          {/* Savings Pill */}
                          {savingsAmount > 0 && (
                            <div className="mt-1">
                              <span className="inline-block bg-[#94622D]/10 text-[#94622D] text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded">
                                {t(`وفّر ${savingsAmount.toLocaleString('en-US')} ج.م`, `Save LE ${savingsAmount.toLocaleString('en-US')}`)}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Primary CTA Button: «تسوق العرض» */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCardClick(product.id);
                        }}
                        className="w-full mt-3.5 py-2 px-3 sm:py-2.5 sm:px-4 bg-[#94622D] hover:bg-[#7D5225] text-white active:scale-[0.98] text-xs sm:text-sm font-semibold transition-all duration-200 text-center rounded-xl touch-manipulation min-h-[40px] flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                      >
                        <Tag className="w-3.5 h-3.5" />
                        <span>{t('تسوق العرض', 'Shop Offer')}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
        </div>

        {/* Fixed-Price Product Bundles Highlight */}
        {!isLoading && activeBundles.length > 0 && (
          <div className="mt-8 pt-6 border-t border-[#EAE3D8] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-[#241710] text-[#EED8BE] flex items-center justify-center shrink-0">
                  <Layers className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-[#241710]">
                    {t('باقات التوفير بسعر ثابت', 'Fixed-Price Value Bundles')}
                  </h3>
                  <p className="text-xs text-[#8A796B]">
                    {t(
                      'مجموعات منتقاة بسعر إجمالي موحد أقل من شراء القطع منفردة',
                      'Curated multi-piece sets offered at one fixed discounted bundle price'
                    )}
                  </p>
                </div>
              </div>
              {activeBundles.length > 2 && (
                <button
                  type="button"
                  onClick={() => navigateTo('offers')}
                  className="text-xs font-bold text-[#94622D] hover:underline self-start sm:self-center cursor-pointer"
                >
                  {t(`عرض كل الباقات (${activeBundles.length})`, `View all ${activeBundles.length} bundles`)}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
              {activeBundles.slice(0, 2).map((bundle) => {
                const endsFormatted = formatOfferBusinessDate(
                  bundle.offer.ends_at,
                  isRtl ? 'ar-EG' : 'en-US'
                );
                const isAddingThis = addingBundleId === bundle.offer.id;

                return (
                  <article
                    key={`home-bundle-${bundle.offer.id}`}
                    className="bg-white rounded-2xl border border-[#EAE3D8] hover:border-[#94622D] shadow-xs hover:shadow-md transition-all duration-300 p-4 sm:p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#241710] text-[#EED8BE] text-[10px] font-bold">
                            {t('باقة بسعر ثابت', 'Fixed Bundle')}
                          </span>
                          {bundle.savingsPercentage > 0 && (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#94622D] text-white text-[10px] font-bold">
                              -{bundle.savingsPercentage}%
                            </span>
                          )}
                        </div>
                        {endsFormatted && (
                          <span className="text-[11px] text-[#8A796B] flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-[#94622D]" />
                            <span>{t(`حتى ${endsFormatted}`, `Until ${endsFormatted}`)}</span>
                          </span>
                        )}
                      </div>

                      <h4 className="text-base font-bold text-[#241710]">
                        {getName(bundle.offer)}
                      </h4>

                      <div className="flex flex-wrap gap-2">
                        {bundle.items.map((line, i) => (
                          <button
                            key={`${bundle.offer.id}-thumb-${line.product.id}-${i}`}
                            type="button"
                            onClick={() => navigateTo('product', { productId: line.product.id })}
                            className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#F2E8D7] border border-[#EAE3D8] text-start transition-colors cursor-pointer"
                          >
                            <div className="relative w-8 h-8 rounded-lg overflow-hidden bg-white border border-[#EAE3D8] shrink-0 flex items-center justify-center">
                              {line.product.images?.[0] ? (
                                <SafeImage
                                  src={line.product.images[0]}
                                  alt={getName(line.product)}
                                  fill
                                  className="object-contain p-0.5"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <Package className="w-3.5 h-3.5 text-[#8A796B]" />
                              )}
                            </div>
                            <span className="text-[11px] font-semibold text-[#241710] max-w-[140px] truncate">
                              {line.quantity > 1 ? `${line.quantity}× ` : ''}
                              {getName(line.product)}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#F2ECE1] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-baseline gap-2 flex-wrap">
                          <span className="text-lg sm:text-xl font-extrabold text-[#94622D]">
                            {formatEgpPrice(bundle.bundlePrice)}
                          </span>
                          {bundle.originalTotal > bundle.bundlePrice && (
                            <span className="text-xs text-[#8A796B] line-through">
                              {formatEgpPrice(bundle.originalTotal)}
                            </span>
                          )}
                        </div>
                        {bundle.savingsAmount > 0 && (
                          <span className="text-[11px] font-semibold text-[#3A704D]">
                            {t(
                              `وفّر ${formatEgpPrice(bundle.savingsAmount)}`,
                              `Save ${formatEgpPrice(bundle.savingsAmount)}`
                            )}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={isAddingThis}
                        onClick={() => handleAddBundle(bundle)}
                        className="px-4 py-2.5 rounded-xl bg-[#241710] hover:bg-[#3D291D] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 touch-manipulation min-h-[40px] cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5 text-[#EED8BE]" />
                        <span>
                          {isAddingThis
                            ? t('جاري الإضافة...', 'Adding...')
                            : t('أضف الباقة للسلة', 'Add Bundle')}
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
    </section>
  );
}

export default SpecialOffersSection;
