'use client';

import React, { useMemo, useState, useCallback } from 'react';
import {
  Tag,
  Sparkles,
  Package,
  ShoppingBag,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Percent,
  Layers,
  AlertCircle,
  RefreshCw,
  Check,
} from 'lucide-react';
import { useToccoStore } from '@/lib/store';
import { useLanguage } from '@/lib/context/LanguageContext';
import { Product } from '@/types';
import { ProductCardImage } from '@/components/ProductCardImage';
import SafeImage from '@/components/SafeImage';
import {
  calculateProductPricing,
  formatOfferBusinessDate,
  isOfferActive,
  resolveActiveBundles,
  resolveActiveOfferForProduct,
  ResolvedBundleOffer,
} from '@/lib/offerUtils';
import { normalizeApiError } from '@/lib/api/errors';

type OffersFilterTab = 'ALL' | 'PERCENTAGE' | 'BUNDLE';

interface CampaignProductGroup {
  key: string;
  title: string;
  percentage: number;
  endsAt: string | null | undefined;
  items: {
    product: Product;
    originalPrice: number;
    discountedPrice: number;
    discountPercentage: number;
    savingsAmount: number;
  }[];
}

export default function OffersView() {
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

  const [activeTab, setActiveTab] = useState<OffersFilterTab>('ALL');
  const [addingBundleId, setAddingBundleId] = useState<number | null>(null);
  const [bundleActionError, setBundleActionError] = useState<string | null>(null);

  const isLoading = isCatalogLoading || isOffersLoading;

  const activeProducts = useMemo(
    () => (products || []).filter((p) => p.isPublished !== false && !(p as any).deleted_at),
    [products]
  );

  const activeOffers = useMemo(() => {
    const now = new Date();
    return (offers || []).filter((o) => isOfferActive(o, now));
  }, [offers]);

  const activeBundles = useMemo(
    () => resolveActiveBundles(offers || [], activeProducts),
    [offers, activeProducts]
  );

  const campaignGroups = useMemo<CampaignProductGroup[]>(() => {
    const groupsMap = new Map<string, CampaignProductGroup>();

    for (const product of activeProducts) {
      const pricing = calculateProductPricing(product, activeOffers);
      if (
        !pricing.hasDiscount ||
        !pricing.originalPrice ||
        pricing.originalPrice <= pricing.finalPrice ||
        pricing.finalPrice <= 0
      ) {
        continue;
      }

      const matched = resolveActiveOfferForProduct(product, activeOffers);
      const campaignId = matched?.offer?.id ? `offer-${matched.offer.id}` : 'direct-discounts';
      const campaignTitle = matched?.offer
        ? getName(matched.offer)
        : pricing.offerName || t('تخفيضات مباشرة على المنتجات', 'Direct Product Markdowns');
      const groupPct = matched?.discountPercentage || pricing.discountPercentage;

      if (!groupsMap.has(campaignId)) {
        groupsMap.set(campaignId, {
          key: campaignId,
          title: campaignTitle,
          percentage: groupPct,
          endsAt: matched?.offer?.ends_at || pricing.endsAt,
          items: [],
        });
      }

      groupsMap.get(campaignId)!.items.push({
        product,
        originalPrice: pricing.originalPrice,
        discountedPrice: pricing.finalPrice,
        discountPercentage: pricing.discountPercentage,
        savingsAmount: pricing.savingsAmount,
      });
    }

    return Array.from(groupsMap.values())
      .map((group) => ({
        ...group,
        items: [...group.items].sort((a, b) => b.discountPercentage - a.discountPercentage),
      }))
      .sort((a, b) => b.percentage - a.percentage);
  }, [activeProducts, activeOffers, getName, t]);

  const totalDiscountedProducts = useMemo(
    () => campaignGroups.reduce((sum, g) => sum + g.items.length, 0),
    [campaignGroups]
  );

  const getCategoryLabel = useCallback(
    (product: Product): string => {
      if (product.subcategoryIds && product.subcategoryIds.length > 0) {
        const foundSub = subcategories.find(
          (s) => String(s.id) === String(product.subcategoryIds[0])
        );
        if (foundSub) return getName(foundSub);
      }
      if (product.categoryId) {
        const foundCat = categories.find((c) => String(c.id) === String(product.categoryId));
        if (foundCat) return getName(foundCat);
      }
      return t('عالم السجاد', 'Alamelsgad');
    },
    [categories, subcategories, getName, t]
  );

  const formatEgpPrice = (amount: number) => {
    const formatted = amount.toLocaleString('en-US');
    return isRtl ? `${formatted} ج.م` : `LE ${formatted} EGP`;
  };

  const handleAddBundleToCart = async (bundle: ResolvedBundleOffer) => {
    setBundleActionError(null);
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
    } catch (err: any) {
      setBundleActionError(
        normalizeApiError(err).message ||
          t('تعذر إضافة الباقة إلى السلة حالياً.', 'Unable to add bundle to bag right now.')
      );
    } finally {
      setAddingBundleId(null);
    }
  };

  const showBundlesSection =
    activeBundles.length > 0 && (activeTab === 'ALL' || activeTab === 'BUNDLE');
  const showPercentageSection =
    campaignGroups.length > 0 && (activeTab === 'ALL' || activeTab === 'PERCENTAGE');

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="min-h-screen bg-[#FAF7F2]">
      {/* Editorial Hero Banner */}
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
                <span>{t('العروض والتخفيضات المعتمدة', 'Verified Active Promotions')}</span>
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-white">
                {t('العروض والباقات الحصرية', 'Exclusive Offers & Bundles')}
              </h1>
              <p className="text-xs sm:text-sm text-[#D6C7B6] leading-relaxed">
                {t(
                  'استفد من أقوى الخصومات النسبية والباقات المصممة بسعر ثابت على أرقى تشكيلات السجاد التركي والشرقي، محدثة مباشرة من نظام عالم السجاد.',
                  'Explore curated percentage markdowns and fixed-price bundles across our fine carpet collections, updated live.'
                )}
              </p>
            </div>

            {!isLoading && (totalDiscountedProducts > 0 || activeBundles.length > 0) && (
              <div className="flex flex-wrap gap-3 shrink-0">
                {totalDiscountedProducts > 0 && (
                  <div className="px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xs">
                    <span className="text-[11px] text-[#D6C7B6] block">
                      {t('منتجات بخصم نسبة مئوية', 'Percentage Deals')}
                    </span>
                    <span className="text-lg font-bold text-[#EED8BE]">
                      {totalDiscountedProducts} {t('منتج', 'Items')}
                    </span>
                  </div>
                )}
                {activeBundles.length > 0 && (
                  <div className="px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xs">
                    <span className="text-[11px] text-[#D6C7B6] block">
                      {t('باقات بسعر ثابت', 'Fixed Bundles')}
                    </span>
                    <span className="text-lg font-bold text-[#EED8BE]">
                      {activeBundles.length} {t('باقة', 'Bundles')}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Promotion Type Filter Tabs */}
          {!isLoading && (campaignGroups.length > 0 || activeBundles.length > 0) && (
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
                {t('جميع العروض', 'All Promotions')}
              </button>
              {campaignGroups.length > 0 && (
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
                  <span>{t('عروض الخصم (%)', 'Percentage Discounts')}</span>
                </button>
              )}
              {activeBundles.length > 0 && (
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
                  <span>{t('باقات بسعر ثابت', 'Fixed-Price Bundles')}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12">
        {/* Error States */}
        {(offersError || bundleActionError) && (
          <div className="p-4 sm:p-5 rounded-2xl bg-[#FFF6F6] border border-[#F5C2C2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-[#B91C1C]">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <p className="text-xs sm:text-sm font-semibold">
                {bundleActionError || offersError}
              </p>
            </div>
            {offersError && (
              <button
                type="button"
                onClick={reloadOffers}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#94622D] text-white text-xs font-semibold hover:bg-[#7D5225] transition-colors shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t('إعادة المحاولة', 'Retry')}</span>
              </button>
            )}
          </div>
        )}

        {/* Skeleton Loading */}
        {isLoading && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={`offers-page-skeleton-${idx}`}
                className="animate-pulse bg-white rounded-2xl border border-[#EAE3D8] overflow-hidden"
              >
                <div className="aspect-[4/3] bg-[#EFE9DF]" />
                <div className="p-4 space-y-2.5">
                  <div className="h-3 bg-[#EAE3D8] rounded w-1/3" />
                  <div className="h-4 bg-[#EAE3D8] rounded w-3/4" />
                  <div className="h-5 bg-[#EAE3D8] rounded w-1/2" />
                  <div className="h-10 bg-[#EAE3D8] rounded-xl mt-3" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !offersError && campaignGroups.length === 0 && activeBundles.length === 0 && (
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

        {/* SECTION 1: Fixed-Price Product Bundles */}
        {!isLoading && showBundlesSection && (
          <section aria-label={t('باقات التوفير بسعر ثابت', 'Fixed-Price Bundles')} className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-[#EAE3D8]">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[#94622D] text-xs font-bold mb-1">
                  <Layers className="w-3.5 h-3.5" />
                  <span>{t('باقات بسعر ثابت', 'Fixed-Price Bundles')}</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#241710]">
                  {t('باقات التوفير المتكاملة', 'Curated Value Bundles')}
                </h2>
              </div>
              <span className="text-xs text-[#8A796B] font-medium">
                {t(
                  'سعر إجمالي ثابت يشمل جميع القطع داخل الباقة',
                  'One fixed bundle price covering every included piece'
                )}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {activeBundles.map((bundle) => {
                const endsFormatted = formatOfferBusinessDate(
                  bundle.offer.ends_at,
                  isRtl ? 'ar-EG' : 'en-US'
                );
                const isAddingThis = addingBundleId === bundle.offer.id;

                return (
                  <article
                    key={`bundle-${bundle.offer.id}`}
                    className="bg-white rounded-3xl border border-[#E5DACD] hover:border-[#94622D] shadow-xs hover:shadow-lg transition-all duration-300 overflow-hidden flex flex-col justify-between"
                  >
                    <div className="p-5 sm:p-6 space-y-5">
                      {/* Bundle Header */}
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#241710] text-[#EED8BE] text-[10px] font-bold">
                              <Layers className="w-3 h-3" />
                              <span>{t('باقة بسعر ثابت', 'Fixed Bundle')}</span>
                            </span>
                            {bundle.savingsPercentage > 0 && (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#94622D] text-white text-[10px] font-bold">
                                {t(`وفّر ${bundle.savingsPercentage}%`, `Save ${bundle.savingsPercentage}%`)}
                              </span>
                            )}
                          </div>
                          <h3 className="text-lg sm:text-xl font-bold text-[#241710]">
                            {getName(bundle.offer)}
                          </h3>
                        </div>

                        {endsFormatted && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF5EB] border border-[#E8DEC0] text-[11px] font-medium text-[#6F5D4F]">
                            <Calendar className="w-3 h-3 text-[#94622D]" />
                            <span>
                              {t(`ساري حتى ${endsFormatted}`, `Valid until ${endsFormatted}`)}
                            </span>
                          </span>
                        )}
                      </div>

                      {/* Included Products */}
                      <div className="space-y-2.5">
                        <p className="text-xs font-bold text-[#6F5D4F]">
                          {t(`محتويات الباقة (${bundle.items.length} قطع):`, `Bundle Includes (${bundle.items.length} items):`)}
                        </p>
                        <div className="space-y-2">
                          {bundle.items.map((line, lineIdx) => (
                            <div
                              key={`${bundle.offer.id}-item-${line.product.id}-${line.sizeId ?? lineIdx}`}
                              onClick={() => navigateTo('product', { productId: line.product.id })}
                              className="p-2.5 rounded-2xl bg-[#FAF8F5] hover:bg-[#F5EFE6] border border-[#EAE3D8] flex items-center justify-between gap-3 cursor-pointer transition-colors"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-white border border-[#EAE3D8] shrink-0 p-1 flex items-center justify-center">
                                  {line.product.images?.[0] ? (
                                    <SafeImage
                                      src={line.product.images[0]}
                                      alt={getName(line.product)}
                                      fill
                                      className="object-contain"
                                      referrerPolicy="no-referrer"
                                    />
                                  ) : (
                                    <Package className="w-5 h-5 text-[#8A796B]" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs sm:text-sm font-bold text-[#241710] truncate">
                                    {getName(line.product)}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#8A796B]">
                                    <span>× {line.quantity}</span>
                                    {line.sizeLabel && <span>• {line.sizeLabel}</span>}
                                    {line.product.isArawal && (
                                      <span>• {t('أروال بالمتر', 'Roll by Meter')}</span>
                                    )}
                                  </div>
                                </div>
                              </div>
                              {line.unitOriginalPrice > 0 && (
                                <span className="text-xs font-mono text-[#6F5D4F] shrink-0">
                                  {formatEgpPrice(line.unitOriginalPrice * line.quantity)}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Bundle Pricing & CTA Footer */}
                    <div className="px-5 sm:px-6 py-4 bg-[#FAF5EB]/70 border-t border-[#EAE3D8] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-baseline gap-2.5 flex-wrap">
                          <span className="text-xl sm:text-2xl font-extrabold text-[#94622D]">
                            {formatEgpPrice(bundle.bundlePrice)}
                          </span>
                          {bundle.originalTotal > bundle.bundlePrice && (
                            <span className="text-xs sm:text-sm text-[#8A796B] line-through">
                              {formatEgpPrice(bundle.originalTotal)}
                            </span>
                          )}
                        </div>
                        {bundle.savingsAmount > 0 && (
                          <p className="text-[11px] font-bold text-emerald-800 mt-0.5 flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" />
                            <span>
                              {t(
                                `توفر ${formatEgpPrice(bundle.savingsAmount)} عند طلب الباقة`,
                                `Save ${formatEgpPrice(bundle.savingsAmount)} on this bundle`
                              )}
                            </span>
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={isAddingThis}
                        onClick={() => handleAddBundleToCart(bundle)}
                        className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#241710] hover:bg-[#3D291D] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all shadow-xs disabled:opacity-60 touch-manipulation min-h-[42px] cursor-pointer"
                      >
                        <ShoppingBag className="w-4 h-4 text-[#EED8BE]" />
                        <span>
                          {isAddingThis
                            ? t('جاري الإضافة...', 'Adding...')
                            : t('أضف الباقة للسلة', 'Add Bundle to Bag')}
                        </span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* SECTION 2: Percentage Discount Campaigns */}
        {!isLoading && showPercentageSection && (
          <section aria-label={t('عروض الخصم النسبي', 'Percentage Discount Promotions')} className="space-y-10">
            {campaignGroups.map((group) => {
              const endsFormatted = formatOfferBusinessDate(
                group.endsAt,
                isRtl ? 'ar-EG' : 'en-US'
              );
              return (
                <div key={group.key} className="space-y-5">
                  {/* Campaign Section Header */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#EAE3D8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-[#94622D] text-white font-extrabold text-sm flex items-center justify-center shrink-0 shadow-xs">
                        -{group.percentage}%
                      </div>
                      <div>
                        <h2 className="text-base sm:text-lg font-bold text-[#241710]">
                          {group.title}
                        </h2>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#8A796B] mt-0.5">
                          <span>
                            {t(
                              `يشمل ${group.items.length} منتج بخصم فعال`,
                              `Includes ${group.items.length} discounted products`
                            )}
                          </span>
                          {endsFormatted && (
                            <span className="inline-flex items-center gap-1 text-[#94622D] font-semibold">
                              <Calendar className="w-3 h-3" />
                              <span>{t(`ساري حتى ${endsFormatted}`, `Ends ${endsFormatted}`)}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Responsive Product Cards Grid */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
                    {group.items.map(({ product, originalPrice, discountedPrice, discountPercentage, savingsAmount }) => (
                      <article
                        key={`${group.key}-${product.id}`}
                        onClick={() => navigateTo('product', { productId: product.id })}
                        className="group flex flex-col bg-white rounded-2xl overflow-hidden border border-[#EAE3D8] hover:border-[#94622D] hover:shadow-lg transition-all duration-300 cursor-pointer"
                      >
                        <div className="relative w-full overflow-hidden bg-[#F7F5F0] rounded-t-2xl">
                          <ProductCardImage
                            src={product.images?.[0]}
                            alt={getName(product)}
                          />
                          <div className="absolute top-2.5 start-2.5 bg-[#94622D] text-white text-[10px] sm:text-xs font-bold px-2.5 py-0.5 rounded-full shadow-xs flex items-center gap-1 select-none z-10">
                            <span>-{discountPercentage}%</span>
                            <span className="text-[9px] font-normal">{t('خصم', 'OFF')}</span>
                          </div>
                        </div>

                        <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between">
                          <div>
                            <span className="text-[10px] sm:text-[11px] text-[#8A796B] uppercase tracking-wider block font-medium">
                              {getCategoryLabel(product)}
                            </span>
                            <h3 className="text-xs sm:text-sm md:text-base font-normal text-[#1C1A19] group-hover:text-[#94622D] transition-colors line-clamp-1 leading-snug mt-0.5">
                              {getName(product)}
                            </h3>

                            <div className="mt-2.5 pt-2 border-t border-[#F2ECE1]">
                              <div className="flex items-baseline gap-2 flex-wrap">
                                <span className="text-sm sm:text-base md:text-lg font-bold text-[#94622D]">
                                  {formatEgpPrice(discountedPrice)}
                                </span>
                                <span className="text-xs text-[#8A796B] line-through">
                                  {formatEgpPrice(originalPrice)}
                                </span>
                              </div>
                              {savingsAmount > 0 && (
                                <span className="inline-block mt-1 bg-[#94622D]/10 text-[#94622D] text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded">
                                  {t(`وفّر ${formatEgpPrice(savingsAmount)}`, `Save ${formatEgpPrice(savingsAmount)}`)}
                                </span>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigateTo('product', { productId: product.id });
                            }}
                            className="w-full mt-3.5 py-2 px-3 sm:py-2.5 sm:px-4 bg-[#94622D] hover:bg-[#7D5225] text-white text-xs sm:text-sm font-semibold transition-all duration-200 rounded-xl touch-manipulation min-h-[40px] flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Tag className="w-3.5 h-3.5" />
                            <span>{t('تسوق العرض', 'Shop Offer')}</span>
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              );
            })}
          </section>
        )}
      </div>
    </div>
  );
}
