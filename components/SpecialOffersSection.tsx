'use client';

import React, { useRef, useMemo } from 'react';
import { useToccoStore } from '@/lib/store';
import { useLanguage } from '@/lib/context/LanguageContext';
import {
  Tag,
  Sparkles,
  AlertCircle,
  RefreshCw,
  Layers,
  Calendar,
  Percent,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import { isOfferActive, resolveOfferCardPreview, OfferCardPreview } from '@/lib/offerUtils';
import { ProductCardImage } from '@/components/ProductCardImage';

export function SpecialOffersSection() {
  const {
    products,
    subcategories,
    offers,
    isOffersLoading,
    offersError,
    reloadOffers,
    isCatalogLoading,
    navigateTo,
  } = useToccoStore();
  const { t, isRtl, getName } = useLanguage();

  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Mouse click-and-drag tracking refs (Desktop) — Identical to NewArrivalSection
  const isMouseDown = useRef(false);
  const isDragging = useRef(false);
  const startX = useRef(0);
  const scrollStartLeft = useRef(0);
  const dragDistance = useRef(0);

  const promotionCards = useMemo<OfferCardPreview[]>(() => {
    const now = new Date();
    const active = (offers || []).filter((o) => isOfferActive(o, now));
    return active.map((offer) => resolveOfferCardPreview(offer, products || [], subcategories || []));
  }, [offers, products, subcategories]);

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

  const handleOpenOffer = (offerId: number) => {
    if (isDragging.current) return;
    navigateTo('offer-detail', { offerId: String(offerId) });
  };

  const isLoading = isCatalogLoading || isOffersLoading;

  if (!isLoading && promotionCards.length === 0 && !offersError) {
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
              <span>{t('عروض وبرامج توفير حصرية', 'Curated Promotions & Exclusive Bundles')}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-normal text-[#1C1A19] tracking-tight">
              {t('عروض مميزة', 'Special Offers')}
            </h2>
            <p className="text-xs sm:text-sm text-[#8A796B] mt-1.5 max-w-xl">
              {t(
                'وفّر أكثر عبر استكشاف عروضنا الحالية والضغط على أي عرض لاستعراض المنتجات المشمولة فيه',
                'Save more by exploring our active promotions — select any campaign to view its dedicated products'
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

        {/* Error State Banner */}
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

        {/* Promotion Cards Track — Horizontal Scroll / Snap */}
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
          {isLoading && promotionCards.length === 0
            ? Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={`offer-skeleton-${idx}`}
                  className="w-[260px] sm:w-[310px] md:w-[330px] shrink-0 animate-pulse flex flex-col snap-start bg-white rounded-2xl border border-[#EAE3D8] overflow-hidden"
                >
                  <div className="w-full aspect-[4/3] bg-[#EFE9DF]" />
                  <div className="p-4 space-y-2.5">
                    <div className="h-3 bg-[#EAE3D8] rounded w-1/3" />
                    <div className="h-5 bg-[#EAE3D8] rounded w-3/4" />
                    <div className="h-3 bg-[#EAE3D8] rounded w-2/3" />
                    <div className="h-10 bg-[#EAE3D8] rounded-xl mt-3" />
                  </div>
                </div>
              ))
            : promotionCards.map((card) => {
                const { offer, isBundle, previewImage, endsAtFormattedAr, endsAtFormattedEn } = card;
                const endsText = isRtl ? endsAtFormattedAr : endsAtFormattedEn;

                return (
                  <article
                    key={`promo-card-${offer.id}`}
                    onClick={() => handleOpenOffer(offer.id)}
                    className="w-[260px] sm:w-[310px] md:w-[330px] shrink-0 flex flex-col group cursor-pointer snap-start bg-white rounded-2xl border border-[#EAE3D8] hover:border-[#94622D] hover:shadow-lg transition-all duration-300 overflow-hidden"
                  >
                    {/* Image Header */}
                    <div className="relative w-full overflow-hidden bg-[#F7F5F0] rounded-t-2xl">
                      {previewImage ? (
                        <ProductCardImage src={previewImage} alt={getName(offer)} />
                      ) : (
                        <div className="w-full aspect-[4/3] bg-gradient-to-br from-[#2C1C13] to-[#1C120B] text-white flex flex-col items-center justify-center p-6 text-center">
                          <div className="w-12 h-12 rounded-full bg-[#C49F74]/20 border border-[#C49F74]/40 flex items-center justify-center mb-2">
                            {isBundle ? (
                              <Layers className="w-6 h-6 text-[#EED8BE]" />
                            ) : (
                              <Percent className="w-6 h-6 text-[#EED8BE]" />
                            )}
                          </div>
                          <span className="text-xs font-bold text-[#EED8BE]">
                            {isBundle ? t('باقة التوفير', 'Value Bundle') : t('عرض خصم حصري', 'Exclusive Offer')}
                          </span>
                        </div>
                      )}

                      {/* Primary Discount / Bundle Pill */}
                      <div className="absolute top-3 start-3 bg-[#94622D] text-white text-[11px] sm:text-xs font-bold px-3 py-1 rounded-full shadow-xs select-none z-10">
                        {isRtl ? card.discountLabelAr : card.discountLabelEn}
                      </div>

                      {/* Promotion Type Badge */}
                      <div className="absolute bottom-2.5 end-2.5 bg-[#21160F]/85 text-[#FAF7F2] text-[10px] font-semibold px-2.5 py-1 rounded-lg backdrop-blur-xs flex items-center gap-1 select-none z-10">
                        {isBundle ? <Layers className="w-3 h-3 text-[#EED8BE]" /> : <Tag className="w-3 h-3 text-[#EED8BE]" />}
                        <span>{isBundle ? t('باقة بسعر ثابت', 'Fixed-Price Bundle') : t('خصم نسبة مئوية', 'Percentage Discount')}</span>
                      </div>
                    </div>

                    {/* Promotion Details */}
                    <div className="p-4 flex-1 flex flex-col justify-between bg-white">
                      <div className="space-y-1.5">
                        <h3 className="text-sm sm:text-base font-bold text-[#1C1A19] group-hover:text-[#94622D] transition-colors line-clamp-2 leading-snug">
                          {getName(offer)}
                        </h3>

                        <p className="text-xs text-[#6F5D4F] leading-relaxed line-clamp-2">
                          {isRtl ? card.summaryAr : card.summaryEn}
                        </p>

                        {endsText && (
                          <div className="pt-1 flex items-center gap-1.5 text-[11px] text-[#8A796B]">
                            <Calendar className="w-3.5 h-3.5 text-[#94622D]" />
                            <span>{t(`ساري حتى ${endsText}`, `Valid until ${endsText}`)}</span>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenOffer(offer.id);
                        }}
                        className="w-full mt-4 py-2.5 px-4 bg-[#241710] group-hover:bg-[#94622D] text-white text-xs sm:text-sm font-semibold transition-all duration-200 rounded-xl touch-manipulation min-h-[40px] flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <span>{t('اكتشف العرض', 'Explore Offer')}</span>
                        {isRtl ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </article>
                );
              })}
        </div>
      </div>
    </section>
  );
}

export default SpecialOffersSection;
