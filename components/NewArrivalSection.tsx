'use client';

import React, { useRef, useCallback } from 'react';
import { useToccoStore } from '@/lib/store';
import { useLanguage } from '@/lib/context/LanguageContext';
import { Product } from '@/types';
import { ProductCardImage } from '@/components/ProductCardImage';
import { calculateProductPricing, resolveActiveOfferForProduct } from '@/lib/offerUtils';

export default function NewArrivalSection() {
  const {
    newArrivals,
    isNewArrivalsLoading,
    newArrivalsError,
    reloadNewArrivals,
    offers,
    categories,
    subcategories,
    navigateTo,
    addToCart,
    isCatalogLoading,
  } = useToccoStore();
  const { t, isRtl, getName } = useLanguage();

  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Mouse click-and-drag tracking refs (Desktop)
  const isMouseDown = useRef(false);
  const isDragging = useRef(false);
  const startX = useRef(0);
  const scrollStartLeft = useRef(0);
  const dragDistance = useRef(0);

  // Helper to resolve category or subcategory name for card header (e.g. HARIR)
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
      return 'HARIR';
    },
    [categories, subcategories, getName]
  );

  // Helper to determine discount details for a product
  const getProductDiscount = useCallback(
    (product: Product) => {
      if (product.originalPrice && product.originalPrice > product.price) {
        const pct = product.discountPercentage && product.discountPercentage > 0
          ? Math.round(product.discountPercentage)
          : Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100);
        return {
          hasDiscount: true,
          percentage: pct,
          originalPrice: product.originalPrice,
          currentPrice: product.price,
        };
      }

      const pricing = calculateProductPricing(product, offers);
      if (pricing.hasDiscount) {
        return {
          hasDiscount: true,
          percentage: pricing.discountPercentage,
          originalPrice: pricing.originalPrice || product.price,
          currentPrice: pricing.finalPrice,
        };
      }
      return {
        hasDiscount: false,
        percentage: 0,
        originalPrice: product.price,
        currentPrice: product.price,
      };
    },
    [offers]
  );

  // Smooth mouse drag interactions on desktop
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return; // Main button only
    const container = scrollContainerRef.current;
    if (!container) return;

    isMouseDown.current = true;
    isDragging.current = false;
    dragDistance.current = 0;
    startX.current = e.pageX;
    scrollStartLeft.current = container.scrollLeft;

    // Temporarily disable smooth scroll so dragging responds instantly to mouse
    container.style.scrollBehavior = 'auto';
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isMouseDown.current) return;
    const container = scrollContainerRef.current;
    if (!container) return;

    const deltaX = e.pageX - startX.current;
    dragDistance.current += Math.abs(deltaX);

    if (Math.abs(deltaX) > 4) {
      isDragging.current = true;
    }

    // Modern browsers handle scrollLeft in RTL with either negative or inverted offsets
    const isDocRtl = document.documentElement.dir === 'rtl' || isRtl;
    const directionMultiplier = isDocRtl ? -1 : 1;
    container.scrollLeft = scrollStartLeft.current - deltaX * directionMultiplier;
  };

  const handleMouseUpOrLeave = () => {
    if (!isMouseDown.current) return;
    isMouseDown.current = false;
    const container = scrollContainerRef.current;
    if (container) {
      container.style.scrollBehavior = 'smooth';
    }
    // Release drag lock slightly delayed so that clicking doesn't fire after drag
    setTimeout(() => {
      isDragging.current = false;
    }, 60);
  };

  // Card click handler (prevent navigation when user was dragging)
  const handleCardClick = (productId: string) => {
    if (isDragging.current) return;
    navigateTo('product', { productId });
  };

  // Buy Now click handler
  const handleBuyNow = (e: React.MouseEvent, product: Product, finalPrice: number) => {
    e.stopPropagation();
    if (isDragging.current) return;

    if (product.isArawal) {
      // Custom dimension products need meter length selection
      navigateTo('product', { productId: product.id });
      return;
    }

    const firstSize = product.sizes?.[0];
    const firstSizePrice = firstSize?.price ?? finalPrice;
    const sizeOffer = firstSize
      ? resolveActiveOfferForProduct(product, offers, firstSize.id)
      : null;
    const resolvedUnitPrice =
      firstSize && !firstSize.originalPrice && sizeOffer?.discountPercentage && firstSizePrice > 0
        ? Math.round(firstSizePrice * (1 - sizeOffer.discountPercentage / 100) * 100) / 100
        : firstSizePrice;

    addToCart({
      productId: product.id,
      cartItemType: 'product',
      productName: getName(product),
      productImage: product.images[0] || '',
      unitPrice: resolvedUnitPrice,
      selectedFinish: product.finishes?.[0] || 'MATTE',
      selectedColor: product.colors?.[0],
      selectedSize: firstSize,
      quantity: 1,
    });
  };

  // Format currency matching the reference screenshot:
  // "LE 23,161.00 EGP" / "From LE 19,465.00 EGP"
  const formatEgpPrice = (amount: number, prefixFrom = false) => {
    const formattedNum = amount.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    if (isRtl) {
      return prefixFrom
        ? `من ${amount.toLocaleString('ar-EG')} ج.م`
        : `${amount.toLocaleString('ar-EG')} ج.م`;
    }
    return prefixFrom ? `From LE ${formattedNum} EGP` : `LE ${formattedNum} EGP`;
  };

  const isSectionLoading = isNewArrivalsLoading || (isCatalogLoading && newArrivals.length === 0);

  return (
    <section
      id="new-arrival-section"
      className="py-10 sm:py-14 bg-white border-b border-[#EAE3D8] overflow-hidden"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Title — Clean, minimal, start-aligned */}
        <div className="mb-6 sm:mb-8 flex items-end justify-between gap-4">
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-normal text-[#1C1A19] tracking-tight">
            {t('وصل حديثاً', 'New arrival')}
          </h2>
          {newArrivals.length > 0 && (
            <button
              type="button"
              onClick={() => navigateTo('shop')}
              className="text-xs sm:text-sm font-medium text-[#94622D] hover:text-[#7D5225] transition-colors cursor-pointer shrink-0"
            >
              {t('تسوق الكل', 'View all')}
            </button>
          )}
        </div>

        {newArrivalsError && newArrivals.length === 0 ? (
          <div className="w-full py-10 px-6 rounded-2xl bg-[#FAF8F5] border border-[#EAE3D8] text-center space-y-3">
            <p className="text-sm text-[#736B63]">{newArrivalsError}</p>
            <button
              type="button"
              onClick={reloadNewArrivals}
              className="px-4 py-2 rounded-lg bg-[#241710] text-white text-xs font-bold hover:bg-[#3D291D] transition-colors"
            >
              {t('إعادة المحاولة', 'Try Again')}
            </button>
          </div>
        ) : !isSectionLoading && newArrivals.length === 0 ? (
          <div className="w-full py-10 sm:py-12 px-6 rounded-2xl bg-[#FAF7F2] border border-[#EAE3D8] text-center space-y-3">
            <h3 className="text-base sm:text-lg font-semibold text-[#1C1A19]">
              {t('تشكيلة وصل حديثاً قيد التجهيز', 'New Arrivals Selection Coming Soon')}
            </h3>
            <p className="text-xs sm:text-sm text-[#736B63] max-w-md mx-auto leading-relaxed">
              {t(
                'يتم تحديث قائمة المنتجات المختارة لوصل حديثاً من لوحة التحكم. يمكنك تصفح الكتالوج الكامل الآن لاكتشاف أحدث التشكيلات.',
                'Curated new arrivals will appear here as soon as items are selected from the dashboard. Browse our full collection in the meantime.'
              )}
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => navigateTo('shop')}
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#241710] hover:bg-[#3D291D] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                {t('تصفح جميع السجاد', 'Explore All Carpets')}
              </button>
            </div>
          </div>
        ) : (
          /* Carousel / Slider Track — Smooth Mouse Drag (Desktop) & Native Dual-Axis Touch Gesture (Mobile) */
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
            {isSectionLoading && newArrivals.length === 0
            ? // Loading skeleton cards
              Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={`skeleton-${idx}`}
                  className="w-[195px] sm:w-[250px] md:w-[270px] lg:w-[280px] shrink-0 animate-pulse flex flex-col snap-start"
                >
                  <div className="aspect-[4/3] bg-[#EFE9DF] rounded-xl" />
                  <div className="pt-3 space-y-2">
                    <div className="h-4 bg-[#EAE3D8] rounded w-3/4" />
                    <div className="h-3 bg-[#EAE3D8] rounded w-1/3" />
                    <div className="h-4 bg-[#EAE3D8] rounded w-1/2" />
                    <div className="h-10 bg-[#EAE3D8] rounded-lg mt-3" />
                  </div>
                </div>
              ))
            : newArrivals.map((product) => {
                const discount = getProductDiscount(product);
                const categoryLabel = getCategoryLabel(product);

                return (
                  <article
                    key={`${product.isArawal ? 'arwal' : 'product'}-${product.id}`}
                    onClick={() => handleCardClick(product.id)}
                    className="w-[195px] sm:w-[250px] md:w-[270px] lg:w-[280px] shrink-0 flex flex-col group cursor-pointer snap-start"
                  >
                    {/* Product Image Container (proportional natural height, no dead space) */}
                    <div className="relative w-full overflow-hidden rounded-xl border border-[#EFE9DF] bg-[#F7F5F0]">
                      <ProductCardImage
                        src={product.images[0] || ''}
                        alt={getName(product)}
                      />

                      {/* Discount Badge (e.g. -15% OFF) */}
                      {discount.hasDiscount && (
                        <div className="absolute bottom-2.5 start-2.5 sm:bottom-3 sm:start-3 bg-[#94622D] text-white text-[10px] sm:text-xs font-semibold px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full shadow-xs select-none z-10">
                          -{discount.percentage}% {t('خصم', 'OFF')}
                        </div>
                      )}
                    </div>

                    {/* Product Information */}
                    <div className="pt-3.5 flex-1 flex flex-col justify-between">
                      <div>
                        {/* Product Name */}
                        <h3 className="text-sm sm:text-base font-normal text-[#1C1A19] group-hover:text-[#9E734F] transition-colors line-clamp-1 leading-snug">
                          {getName(product)}
                        </h3>

                        {/* Category / Subcategory Label */}
                        <span className="text-[11px] sm:text-xs text-[#8A796B] uppercase tracking-wider block mt-1">
                          {categoryLabel}
                        </span>

                        {/* Pricing */}
                        <div className="mt-2 min-h-[42px] flex flex-col justify-end">
                          {discount.hasDiscount ? (
                            <>
                              <span className="text-xs text-[#8A796B] line-through block leading-tight">
                                {formatEgpPrice(discount.originalPrice)}
                              </span>
                              <span className="text-sm sm:text-base font-medium text-[#1C1A19] block leading-snug">
                                {formatEgpPrice(discount.currentPrice, true)}
                              </span>
                            </>
                          ) : (
                            <span className="text-sm sm:text-base font-medium text-[#1C1A19] block leading-snug">
                              {formatEgpPrice(discount.currentPrice, Boolean(product.isArawal))}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Buy Now Button — Outlined style with enhanced touch ergonomics */}
                      <button
                        type="button"
                        onClick={(e) => handleBuyNow(e, product, discount.currentPrice)}
                        className="w-full mt-3.5 py-2.5 px-4 border border-[#9E734F] text-[#9E734F] hover:bg-[#9E734F] hover:text-white active:scale-[0.98] text-xs sm:text-sm font-semibold tracking-wide transition-all duration-200 text-center rounded-lg sm:rounded-xs touch-manipulation min-h-[40px] flex items-center justify-center"
                      >
                        {t('شراء الآن', 'Buy Now')}
                      </button>
                    </div>
                  </article>
                );
              })}
          </div>
        )}
      </div>
    </section>
  );
}
