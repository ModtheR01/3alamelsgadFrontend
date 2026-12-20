'use client';

import React from 'react';
import { ArrowLeft, ArrowRight, Calendar } from 'lucide-react';
import { useLanguage } from '@/lib/context/LanguageContext';
import { OfferCardPreview } from '@/lib/offerUtils';

interface OfferPromoCardProps {
  card: OfferCardPreview;
  onExplore: (offerId: number) => void;
  ctaLabel?: string;
  headingLevel?: 'h2' | 'h3';
  className?: string;
}

/**
 * Editorial, text-first promotion card without product imagery or decorative placeholders.
 */
export default function OfferPromoCard({
  card,
  onExplore,
  ctaLabel,
  headingLevel = 'h3',
  className = '',
}: OfferPromoCardProps) {
  const { t, isRtl, getName } = useLanguage();
  const { offer, isBundle, productCount, endsAtFormattedAr, endsAtFormattedEn } = card;

  const offerName = getName(offer);
  const typeLabel = isBundle
    ? t('باقة بسعر ثابت', 'Fixed-Price Bundle')
    : t('خصم نسبة مئوية', 'Percentage Discount');

  const rawOfferWithDesc = offer as unknown as {
    description_ar?: string | null;
    description_en?: string | null;
    description?: string | null;
  };
  const customDescription = isRtl
    ? rawOfferWithDesc.description_ar || rawOfferWithDesc.description
    : rawOfferWithDesc.description_en || rawOfferWithDesc.description;
  const descriptionText =
    (typeof customDescription === 'string' && customDescription.trim()) ||
    (isRtl ? card.summaryAr : card.summaryEn);

  const primaryValue = isRtl ? card.primaryValueAr : card.primaryValueEn;
  const valueCaption = isRtl ? card.valueCaptionAr : card.valueCaptionEn;
  const savingsBadge = isRtl ? card.savingsBadgeAr : card.savingsBadgeEn;
  const endsText = isRtl ? endsAtFormattedAr : endsAtFormattedEn;
  const includedCountText =
    productCount > 0
      ? isRtl
        ? `${productCount} ${productCount === 1 ? 'منتج' : productCount === 2 ? 'منتجان' : productCount <= 10 ? 'منتجات' : 'منتجاً'}`
        : `${productCount} ${productCount === 1 ? 'product' : 'products'}`
      : null;

  const resolvedCta = ctaLabel || t('اكتشف العرض', 'Explore Offer');
  const HeadingTag = headingLevel;

  return (
    <article
      onClick={() => onExplore(offer.id)}
      className={`group relative flex flex-col bg-white rounded-2xl border border-[#E6DDD0] hover:border-[#94622D] shadow-[0_2px_14px_rgba(28,26,25,0.04)] hover:shadow-[0_14px_32px_rgba(36,23,16,0.10)] hover:-translate-y-0.5 transition-all duration-300 overflow-hidden cursor-pointer ${className}`}
    >
      {/* Top Hairline Accent */}
      <div
        aria-hidden="true"
        className={`h-1 w-full transition-opacity duration-300 ${
          isBundle
            ? 'bg-gradient-to-r from-[#241710] via-[#5C3D28] to-[#94622D]'
            : 'bg-gradient-to-r from-[#94622D] via-[#C49F74] to-[#E3C69E]'
        }`}
      />

      <div className="p-5 sm:p-6 flex-1 flex flex-col">
        {/* Promotion Type Badge */}
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <span
            className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold tracking-wide select-none border ${
              isBundle
                ? 'bg-[#F4EFEA] text-[#3B2618] border-[#E2D6C8]'
                : 'bg-[#FBF4EB] text-[#8A5622] border-[#EAD5BC]'
            }`}
          >
            {typeLabel}
          </span>

          {!isBundle && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#94622D] text-white text-[11px] font-bold tabular-nums select-none shrink-0">
              {isRtl ? card.discountLabelAr : card.discountLabelEn}
            </span>
          )}
          {isBundle && savingsBadge && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#94622D] text-white text-[11px] font-bold tabular-nums select-none shrink-0">
              {savingsBadge}
            </span>
          )}
        </div>

        {/* Hero Promotion Name */}
        <HeadingTag className="text-lg sm:text-[21px] font-bold text-[#1C1A19] group-hover:text-[#94622D] transition-colors leading-[1.35] tracking-tight line-clamp-2 min-h-[2.7em] mb-3.5">
          {offerName}
        </HeadingTag>

        {/* Value / Discount Highlight Block */}
        <div
          className={`rounded-2xl px-4 py-3.5 mb-4 border ${
            isBundle
              ? 'bg-[#FAF6F0] border-[#EAE0D2]'
              : 'bg-gradient-to-br from-[#FBF6EE] to-[#F6EDE0] border-[#EADBC8]'
          }`}
        >
          <span className="block text-[11px] font-semibold text-[#7A6759] mb-1">
            {valueCaption}
          </span>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span
              className={`text-2xl sm:text-[28px] font-extrabold tracking-tight tabular-nums leading-none ${
                isBundle ? 'text-[#241710]' : 'text-[#94622D]'
              }`}
            >
              {primaryValue}
            </span>

            {isBundle && card.originalPriceFormatted && (
              <span className="text-xs sm:text-sm text-[#8A796B] line-through tabular-nums">
                {isRtl
                  ? `${card.originalPriceFormatted} ج.م`
                  : `LE ${card.originalPriceFormatted}`}
              </span>
            )}
          </div>
        </div>

        {/* Short Description */}
        {descriptionText && (
          <p className="text-xs sm:text-sm text-[#5F4E41] leading-relaxed line-clamp-2 mb-4">
            {descriptionText}
          </p>
        )}

        {/* Structured Metadata: Included Products & Expiration */}
        {(includedCountText || endsText) && (
          <div className="mt-auto pt-3.5 border-t border-[#EFE8DC] space-y-2 text-xs text-[#736255] mb-4">
            {includedCountText && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#8A796B]">
                  {t('المنتجات المشمولة', 'Included Products')}
                </span>
                <span className="font-semibold text-[#241710] tabular-nums">
                  {includedCountText}
                </span>
              </div>
            )}

            {endsText && (
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[#8A796B]">
                  <Calendar className="w-3.5 h-3.5 text-[#94622D] shrink-0" aria-hidden="true" />
                  <span>{t('صلاحية العرض', 'Validity')}</span>
                </span>
                <span className="font-semibold text-[#241710]">
                  {t(`ساري حتى ${endsText}`, `Valid until ${endsText}`)}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Anchored CTA */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onExplore(offer.id);
          }}
          className={`w-full ${
            includedCountText || endsText ? '' : 'mt-auto'
          } py-3 px-4 rounded-xl bg-[#241710] group-hover:bg-[#94622D] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors duration-200 touch-manipulation min-h-[44px] cursor-pointer`}
        >
          <span>{resolvedCta}</span>
          {isRtl ? (
            <ArrowLeft className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
          ) : (
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          )}
        </button>
      </div>
    </article>
  );
}
