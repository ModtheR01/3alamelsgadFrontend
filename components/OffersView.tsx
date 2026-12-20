'use client';

import React, { useMemo, useState } from 'react';
import {
  Tag,
  Sparkles,
  ArrowLeft,
  ArrowRight,
  Percent,
  Layers,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { useToccoStore } from '@/lib/store';
import { useLanguage } from '@/lib/context/LanguageContext';
import OfferPromoCard from '@/components/OfferPromoCard';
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
  const { t, isRtl } = useLanguage();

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
                className="animate-pulse bg-white rounded-2xl border border-[#EAE3D8] overflow-hidden"
              >
                <div className="h-1 bg-[#EAE3D8]" />
                <div className="p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="h-5 bg-[#EFE9DF] rounded-full w-28" />
                    <div className="h-5 bg-[#EAE3D8] rounded-full w-16" />
                  </div>
                  <div className="h-6 bg-[#EAE3D8] rounded w-4/5" />
                  <div className="h-16 bg-[#F5F0E8] rounded-2xl w-full" />
                  <div className="h-3.5 bg-[#EAE3D8] rounded w-3/4" />
                  <div className="h-11 bg-[#EAE3D8] rounded-xl mt-2" />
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
            {visibleCards.map((card) => (
              <OfferPromoCard
                key={`offer-listing-${card.offer.id}`}
                card={card}
                headingLevel="h2"
                ctaLabel={t('اكتشف العرض', 'Explore Offer')}
                onExplore={(offerId) => navigateTo('offer-detail', { offerId: String(offerId) })}
                className="h-full"
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
