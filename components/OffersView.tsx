'use client';

import React, { useMemo, useState } from 'react';
import {
  Tag,
  Sparkles,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Percent,
  Layers,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { useToccoStore } from '@/lib/store';
import { useLanguage } from '@/lib/context/LanguageContext';
import { ProductCardImage } from '@/components/ProductCardImage';
import {
  isOfferActive,
  resolveOfferCardPreview,
  OfferCardPreview,
} from '@/lib/offerUtils';

type OffersFilterTab = 'ALL' | 'PERCENTAGE' | 'BUNDLE';

export default function OffersView() {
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

  const [activeTab, setActiveTab] = useState<OffersFilterTab>('ALL');

  const isLoading = isCatalogLoading || isOffersLoading;

  const activeOfferCards = useMemo<OfferCardPreview[]>(() => {
    const now = new Date();
    return (offers || [])
      .filter((o) => isOfferActive(o, now))
      .map((offer) => resolveOfferCardPreview(offer, products || [], subcategories || []));
  }, [offers, products, subcategories]);

  const percentageCount = useMemo(
    () => activeOfferCards.filter((c) => !c.isBundle).length,
    [activeOfferCards]
  );
  const bundleCount = useMemo(
    () => activeOfferCards.filter((c) => c.isBundle).length,
    [activeOfferCards]
  );

  const visibleCards = useMemo(() => {
    if (activeTab === 'PERCENTAGE') return activeOfferCards.filter((c) => !c.isBundle);
    if (activeTab === 'BUNDLE') return activeOfferCards.filter((c) => c.isBundle);
    return activeOfferCards;
  }, [activeOfferCards, activeTab]);

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="pt-14 sm:pt-20 min-h-screen bg-[#FAF7F2]">
      {/* Editorial Hero Header */}
      <section className="relative bg-gradient-to-br from-[#241710] via-[#342117] to-[#1D120C] text-[#FAF5EB] border-b border-[#3D291D]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="inline-flex items-center gap-1.5 text-xs text-[#EED8BE] hover:text-white mb-5 transition-colors cursor-pointer"
          >
            {isRtl ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
            <span>{t('العودة للرئيسية', 'Back to Home')}</span>
          </button>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#94622D]/30 border border-[#C49F74]/40 text-[#EED8BE] text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t('العروض والتخفيضات النشطة', 'Active Promotions & Campaigns')}</span>
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-white">
                {t('العروض والباقات الحصرية', 'Exclusive Offers & Bundles')}
              </h1>
              <p className="text-xs sm:text-sm text-[#D6C7B6] leading-relaxed">
                {t(
                  'تصفح العروض المتاحة حالياً واختر أي عرض لاستعراض المنتجات المشمولة فيه وأسعارها بعد الخصم.',
                  'Browse active promotional campaigns and select any offer to view only its eligible products and savings.'
                )}
              </p>
            </div>

            {!isLoading && activeOfferCards.length > 0 && (
              <div className="flex flex-wrap gap-3 shrink-0">
                <div className="px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xs">
                  <span className="text-[11px] text-[#D6C7B6] block">
                    {t('إجمالي العروض النشطة', 'Active Offers')}
                  </span>
                  <span className="text-lg font-bold text-[#EED8BE]">
                    {activeOfferCards.length} {t('عرض', 'Offers')}
                  </span>
                </div>
                {bundleCount > 0 && (
                  <div className="px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xs">
                    <span className="text-[11px] text-[#D6C7B6] block">
                      {t('باقات بسعر ثابت', 'Fixed Bundles')}
                    </span>
                    <span className="text-lg font-bold text-[#EED8BE]">
                      {bundleCount} {t('باقة', 'Bundles')}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Filter Tabs */}
          {!isLoading && activeOfferCards.length > 0 && (
            <div className="mt-8 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('ALL')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'ALL'
                    ? 'bg-[#EED8BE] text-[#241710] shadow-xs'
                    : 'bg-white/10 text-[#FAF5EB] hover:bg-white/20'
                }`}
              >
                {t(`جميع العروض (${activeOfferCards.length})`, `All Offers (${activeOfferCards.length})`)}
              </button>
              {percentageCount > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('PERCENTAGE')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                    activeTab === 'PERCENTAGE'
                      ? 'bg-[#EED8BE] text-[#241710] shadow-xs'
                      : 'bg-white/10 text-[#FAF5EB] hover:bg-white/20'
                  }`}
                >
                  <Percent className="w-3.5 h-3.5" />
                  <span>{t(`خصم نسبة مئوية (${percentageCount})`, `Percentage Discounts (${percentageCount})`)}</span>
                </button>
              )}
              {bundleCount > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('BUNDLE')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                    activeTab === 'BUNDLE'
                      ? 'bg-[#EED8BE] text-[#241710] shadow-xs'
                      : 'bg-white/10 text-[#FAF5EB] hover:bg-white/20'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{t(`باقات بسعر ثابت (${bundleCount})`, `Fixed-Price Bundles (${bundleCount})`)}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {/* Error State */}
        {offersError && (
          <div className="mb-8 p-4 sm:p-5 rounded-2xl bg-[#FFF6F6] border border-[#F5C2C2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-[#B91C1C]">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <p className="text-xs sm:text-sm font-semibold">{offersError}</p>
            </div>
            <button
              type="button"
              onClick={reloadOffers}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#94622D] text-white text-xs font-semibold hover:bg-[#7D5225] transition-colors shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t('إعادة المحاولة', 'Retry')}</span>
            </button>
          </div>
        )}

        {/* Skeleton Loading */}
        {isLoading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={`offers-card-skeleton-${idx}`}
                className="animate-pulse bg-white rounded-3xl border border-[#EAE3D8] overflow-hidden"
              >
                <div className="aspect-[4/3] bg-[#EFE9DF]" />
                <div className="p-5 space-y-3">
                  <div className="h-3 bg-[#EAE3D8] rounded w-1/3" />
                  <div className="h-5 bg-[#EAE3D8] rounded w-3/4" />
                  <div className="h-3 bg-[#EAE3D8] rounded w-2/3" />
                  <div className="h-10 bg-[#EAE3D8] rounded-xl mt-4" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !offersError && visibleCards.length === 0 && (
          <div className="bg-white rounded-3xl border border-[#EAE3D8] p-10 sm:p-16 text-center space-y-4 max-w-xl mx-auto">
            <div className="w-14 h-14 rounded-full bg-[#FAF5EB] text-[#94622D] flex items-center justify-center mx-auto">
              <Tag className="w-7 h-7" />
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[#241710]">
              {t('لا توجد عروض ترويجية نشطة حالياً', 'No Active Promotions Right Now')}
            </h2>
            <p className="text-xs sm:text-sm text-[#8A796B] leading-relaxed">
              {t(
                'ترقب عروضنا الموسمية وباقات التوفير قريباً، أو تصفح الكتالوج الكامل للسجاد والأروال.',
                'Check back soon for seasonal offers and fixed-price bundles, or browse our full carpet collection.'
              )}
            </p>
            <button
              type="button"
              onClick={() => navigateTo('shop')}
              className="px-6 py-3 rounded-xl bg-[#241710] hover:bg-[#3D291D] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
            >
              {t('تصفح جميع المنتجات', 'Browse All Carpets')}
            </button>
          </div>
        )}

        {/* Promotion Cards Grid */}
        {!isLoading && visibleCards.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleCards.map((card) => {
              const { offer, isBundle, previewImage, endsAtFormattedAr, endsAtFormattedEn } = card;
              const endsText = isRtl ? endsAtFormattedAr : endsAtFormattedEn;

              return (
                <article
                  key={`offer-listing-${offer.id}`}
                  onClick={() => navigateTo('offer-detail', { offerId: String(offer.id) })}
                  className="group bg-white rounded-3xl border border-[#EAE3D8] hover:border-[#94622D] shadow-xs hover:shadow-xl transition-all duration-300 overflow-hidden flex flex-col cursor-pointer"
                >
                  {/* Visual Cover */}
                  <div className="relative w-full overflow-hidden bg-[#F7F5F0]">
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
                          {isBundle ? t('باقة بسعر ثابت', 'Fixed-Price Bundle') : t('عرض خصم حصري', 'Percentage Offer')}
                        </span>
                      </div>
                    )}

                    {/* Prominent Discount / Bundle Value Badge */}
                    <div className="absolute top-3 start-3 bg-[#94622D] text-white text-xs font-bold px-3 py-1 rounded-full shadow-xs select-none z-10">
                      {isRtl ? card.discountLabelAr : card.discountLabelEn}
                    </div>

                    {/* Promotion Type Pill */}
                    <div className="absolute bottom-3 end-3 bg-[#21160F]/85 text-[#FAF7F2] text-[10px] sm:text-[11px] font-semibold px-2.5 py-1 rounded-lg backdrop-blur-xs flex items-center gap-1.5 select-none z-10">
                      {isBundle ? (
                        <Layers className="w-3.5 h-3.5 text-[#EED8BE]" />
                      ) : (
                        <Tag className="w-3.5 h-3.5 text-[#EED8BE]" />
                      )}
                      <span>
                        {isBundle
                          ? t('باقة بسعر ثابت', 'Fixed-Price Bundle')
                          : t('خصم نسبة مئوية', 'Percentage Discount')}
                      </span>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <h2 className="text-lg sm:text-xl font-bold text-[#241710] group-hover:text-[#94622D] transition-colors leading-snug">
                        {getName(offer)}
                      </h2>
                      <p className="text-xs sm:text-sm text-[#6F5D4F] leading-relaxed">
                        {isRtl ? card.summaryAr : card.summaryEn}
                      </p>

                      {endsText && (
                        <div className="pt-1 flex items-center gap-1.5 text-xs text-[#8A796B]">
                          <Calendar className="w-3.5 h-3.5 text-[#94622D]" />
                          <span>{t(`ساري حتى ${endsText}`, `Valid until ${endsText}`)}</span>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigateTo('offer-detail', { offerId: String(offer.id) });
                      }}
                      className="w-full py-3 px-4 rounded-xl bg-[#241710] group-hover:bg-[#94622D] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors touch-manipulation min-h-[42px] cursor-pointer"
                    >
                      <span>{t('اكتشف العرض', 'Explore Offer')}</span>
                      {isRtl ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
