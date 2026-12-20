'use client';

import React, { useState, useMemo } from 'react';
import { Product, Category } from '@/types';
import {
  BackendOffer,
  OfferCreateRequest,
  OfferType,
  OfferTargetType,
} from '@/types/offer';
import {
  Tag,
  Plus,
  Percent,
  Package,
  Calendar,
  Edit2,
  Trash2,
  Check,
  X,
  AlertCircle,
  Clock,
  Sparkles,
  Search,
  Minus,
  Layers,
  FolderTree,
  Folder,
  ShoppingBag,
  ArrowRight,
  TrendingDown,
  Info,
} from 'lucide-react';
import Image from '@/components/SafeImage';
import {
  OfferScheduleStatus,
  businessEndOfDayIso,
  businessStartOfDayIso,
  formatOfferDate,
  getOfferScheduleStatus,
  getTodayBusinessDateInput,
  isValidDateOnlyString,
  toBusinessDateInput,
} from '@/lib/offerUtils';

interface OffersSectionProps {
  offers: BackendOffer[];
  products: Product[];
  categories?: any[];
  subcategories?: any[];
  isLoading: boolean;
  onSaveOffer: (offerData: OfferCreateRequest, offerId?: number) => Promise<void>;
  onDeleteOffer: (offerId: number) => Promise<void>;
  onRequestDeleteConfirm: (
    title: string,
    message: string,
    onConfirm: () => void | Promise<void>
  ) => void;
}

interface SelectedProductTarget {
  productId: number;
  sizeId: number | null;
  quantity: number;
  discountPercentage?: string;
}

interface SelectedCategoryTarget {
  categoryId: number;
  discountPercentage?: string;
}

interface SelectedSubcategoryTarget {
  subcategoryId: number;
  categoryId?: number;
  discountPercentage?: string;
}

export default function OffersSection({
  offers,
  products,
  categories = [],
  subcategories = [],
  isLoading,
  onSaveOffer,
  onDeleteOffer,
  onRequestDeleteConfirm,
}: OffersSectionProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingOfferId, setEditingOfferId] = useState<number | null>(null);

  // Form State
  const [offerName, setOfferName] = useState('');
  const [offerType, setOfferType] = useState<OfferType>('PERCENTAGE');
  const [targetType, setTargetType] = useState<OfferTargetType>('PRODUCTS');
  const [percentageValue, setPercentageValue] = useState<string>('20');
  const [bundlePriceValue, setBundlePriceValue] = useState<string>('1000');

  // Targeting selections
  const [selectedProductTargets, setSelectedProductTargets] = useState<
    Record<string, SelectedProductTarget>
  >({});
  const [selectedCategories, setSelectedCategories] = useState<
    Record<number, SelectedCategoryTarget>
  >({});
  const [selectedSubcategories, setSelectedSubcategories] = useState<
    Record<number, SelectedSubcategoryTarget>
  >({});

  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [originalDates, setOriginalDates] = useState<{
    startsAtRaw: string | null;
    endsAtRaw: string | null;
    startsAtDate: string;
    endsAtDate: string;
  } | null>(null);
  const [isActive, setIsActive] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | OfferScheduleStatus>('ALL');

  // Search & Filter in modal
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');

  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Filtered products list for product selection tab
  const ordinaryProducts = useMemo(() => {
    return (products || []).filter((p) => !p.isArawal);
  }, [products]);

  const filteredProducts = useMemo(() => {
    let list = ordinaryProducts;
    if (filterCategory !== 'all') {
      list = list.filter((p) => String(p.categoryId) === filterCategory);
    }
    if (!searchQuery.trim()) return list;
    const query = searchQuery.trim().toLowerCase();
    return list.filter((p) => {
      const nameAr = (p.name_ar || p.name || '').toLowerCase();
      const nameEn = (p.name_en || '').toLowerCase();
      return nameAr.includes(query) || nameEn.includes(query);
    });
  }, [ordinaryProducts, searchQuery, filterCategory]);

  // Product counts per category and subcategory
  const productCountByCategory = useMemo(() => {
    const counts: Record<number, number> = {};
    (products || []).forEach((p) => {
      const catId = Number(p.categoryId);
      if (catId) counts[catId] = (counts[catId] || 0) + 1;
    });
    return counts;
  }, [products]);

  const productCountBySubcategory = useMemo(() => {
    const counts: Record<number, number> = {};
    (products || []).forEach((p) => {
      if (p.subcategoryIds && p.subcategoryIds.length > 0) {
        p.subcategoryIds.forEach((sid) => {
          const num = Number(sid);
          if (num) counts[num] = (counts[num] || 0) + 1;
        });
      }
    });
    return counts;
  }, [products]);

  const handleOpenAdd = () => {
    setEditingOfferId(null);
    setOfferName('');
    setOfferType('PERCENTAGE');
    setTargetType('PRODUCTS');
    setPercentageValue('20');
    setBundlePriceValue('1000');
    setSelectedProductTargets({});
    setSelectedCategories({});
    setSelectedSubcategories({});
    setSearchQuery('');
    setFilterCategory('all');
    setStartsAt(getTodayBusinessDateInput());
    setEndsAt('');
    setOriginalDates(null);
    setIsActive(true);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (offer: BackendOffer) => {
    setEditingOfferId(offer.id);
    setOfferName(offer.name_ar || offer.name || offer.name_en || '');
    setOfferType(offer.offer_type);
    setPercentageValue(offer.percentage ? String(offer.percentage) : '20');
    setBundlePriceValue(offer.bundle_price ? String(offer.bundle_price) : '1000');

    // Restore target type (only PRODUCTS or SUBCATEGORIES allowed)
    const inferredTargetType: OfferTargetType =
      offer.target_type === 'SUBCATEGORIES' || (offer.offer_subcategories && offer.offer_subcategories.length > 0)
        ? 'SUBCATEGORIES'
        : 'PRODUCTS';
    setTargetType(inferredTargetType);

    // 1. Restore product targets
    const prods = offer.products || (offer as any).offer_products || [];
    const restoredTargets: Record<string, SelectedProductTarget> = {};

    prods.forEach((p: any) => {
      const pId = Number(p.product_id);
      const sId =
        p.size_id !== undefined && p.size_id !== null
          ? Number(p.size_id)
          : p.size?.id !== undefined && p.size?.id !== null
          ? Number(p.size.id)
          : null;
      const qty = p.quantity || 1;
      const pct = p.discount_percentage ? String(p.discount_percentage) : undefined;

      if (sId !== null) {
        restoredTargets[`${pId}_${sId}`] = {
          productId: pId,
          sizeId: sId,
          quantity: qty,
          discountPercentage: pct,
        };
      } else {
        const matchedProduct = products.find(
          (prod) => parseInt(prod.id.replace(/\D/g, ''), 10) === pId
        );
        if (matchedProduct?.sizes && matchedProduct.sizes.length > 0) {
          matchedProduct.sizes.forEach((s) => {
            const sizeNum = parseInt(s.id.replace(/\D/g, ''), 10);
            restoredTargets[`${pId}_${sizeNum}`] = {
              productId: pId,
              sizeId: sizeNum,
              quantity: qty,
              discountPercentage: pct,
            };
          });
        } else {
          restoredTargets[`${pId}_null`] = {
            productId: pId,
            sizeId: null,
            quantity: qty,
            discountPercentage: pct,
          };
        }
      }
    });
    setSelectedProductTargets(restoredTargets);

    // 2. Restore category targets
    const cats = offer.offer_categories || (offer as any).categories || [];
    const restoredCategories: Record<number, SelectedCategoryTarget> = {};
    cats.forEach((c: any) => {
      const cId = Number(c.category_id || c.id);
      if (cId) {
        restoredCategories[cId] = {
          categoryId: cId,
          discountPercentage: c.discount_percentage ? String(c.discount_percentage) : undefined,
        };
      }
    });
    setSelectedCategories(restoredCategories);

    // 3. Restore subcategory targets
    const subcats = offer.offer_subcategories || (offer as any).subcategories || [];
    const restoredSubcats: Record<number, SelectedSubcategoryTarget> = {};
    subcats.forEach((sc: any) => {
      const scId = Number(sc.subcategory_id || sc.id);
      if (scId) {
        restoredSubcats[scId] = {
          subcategoryId: scId,
          categoryId: sc.category_id ? Number(sc.category_id) : undefined,
          discountPercentage: sc.discount_percentage ? String(sc.discount_percentage) : undefined,
        };
      }
    });
    setSelectedSubcategories(restoredSubcats);

    setSearchQuery('');
    setFilterCategory('all');
    const startDateStr = toBusinessDateInput(offer.starts_at);
    const endDateStr = toBusinessDateInput(offer.ends_at);
    setStartsAt(startDateStr);
    setEndsAt(endDateStr);
    setOriginalDates({
      startsAtRaw: offer.starts_at,
      endsAtRaw: offer.ends_at,
      startsAtDate: startDateStr,
      endsAtDate: endDateStr,
    });
    setIsActive(offer.is_active);
    setFormError(null);
    setIsModalOpen(true);
  };

  // Product Selection Handlers
  const handleToggleProduct = (product: Product) => {
    handleToggleAllSizesForProduct(product);
  };

  const handleToggleAllSizesForProduct = (product: Product) => {
    const pId = parseInt(product.id.replace(/\D/g, ''), 10);
    const hasSizes = product.sizes && product.sizes.length > 0;

    if (hasSizes) {
      const areAllSelected = product.sizes!.every((s) => {
        const sId = parseInt(s.id.replace(/\D/g, ''), 10);
        return Boolean(selectedProductTargets[`${pId}_${sId}`]);
      });

      setSelectedProductTargets((prev) => {
        const next = { ...prev };
        product.sizes!.forEach((s) => {
          const sId = parseInt(s.id.replace(/\D/g, ''), 10);
          const key = `${pId}_${sId}`;
          if (areAllSelected) {
            delete next[key];
          } else {
            next[key] = {
              productId: pId,
              sizeId: sId,
              quantity: 1,
              discountPercentage: prev[key]?.discountPercentage || percentageValue,
            };
          }
        });
        return next;
      });
    } else {
      const key = `${pId}_null`;
      setSelectedProductTargets((prev) => {
        const next = { ...prev };
        if (next[key]) {
          delete next[key];
        } else {
          next[key] = {
            productId: pId,
            sizeId: null,
            quantity: 1,
            discountPercentage: percentageValue,
          };
        }
        return next;
      });
    }
  };

  const handleToggleSize = (productId: number, sizeId: number) => {
    const key = `${productId}_${sizeId}`;
    setSelectedProductTargets((prev) => {
      const next = { ...prev };
      if (next[key]) {
        delete next[key];
      } else {
        next[key] = {
          productId,
          sizeId,
          quantity: 1,
          discountPercentage: percentageValue,
        };
      }
      return next;
    });
  };

  const handleUpdateProductDiscount = (targetKey: string, val: string) => {
    setSelectedProductTargets((prev) => {
      if (!prev[targetKey]) return prev;
      return {
        ...prev,
        [targetKey]: {
          ...prev[targetKey],
          discountPercentage: val,
        },
      };
    });
  };

  const handleApplyDefaultDiscountToAllProducts = () => {
    setSelectedProductTargets((prev) => {
      const next: Record<string, SelectedProductTarget> = {};
      Object.entries(prev).forEach(([key, target]) => {
        next[key] = {
          ...target,
          discountPercentage: percentageValue,
        };
      });
      return next;
    });
  };

  const handleRemoveTarget = (key: string) => {
    setSelectedProductTargets((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleUpdateQuantity = (productId: number, sizeId: number, delta: number) => {
    const key = `${productId}_${sizeId}`;
    setSelectedProductTargets((prev) => {
      if (!prev[key]) return prev;
      const currentQty = prev[key].quantity || 1;
      const nextQty = Math.max(1, currentQty + delta);
      return {
        ...prev,
        [key]: {
          ...prev[key],
          quantity: nextQty,
        },
      };
    });
  };

  // Category Selection Handlers
  const handleToggleCategory = (catId: number) => {
    setSelectedCategories((prev) => {
      const next = { ...prev };
      if (next[catId]) {
        delete next[catId];
      } else {
        next[catId] = {
          categoryId: catId,
          discountPercentage: percentageValue,
        };
      }
      return next;
    });
  };

  const handleUpdateCategoryDiscount = (catId: number, val: string) => {
    setSelectedCategories((prev) => {
      if (!prev[catId]) return prev;
      return {
        ...prev,
        [catId]: {
          ...prev[catId],
          discountPercentage: val,
        },
      };
    });
  };

  // Subcategory Selection Handlers
  const handleToggleSubcategory = (subcatId: number, categoryId?: number) => {
    setSelectedSubcategories((prev) => {
      const next = { ...prev };
      if (next[subcatId]) {
        delete next[subcatId];
      } else {
        next[subcatId] = {
          subcategoryId: subcatId,
          categoryId,
          discountPercentage: percentageValue,
        };
      }
      return next;
    });
  };

  const handleUpdateSubcategoryDiscount = (subcatId: number, val: string) => {
    setSelectedSubcategories((prev) => {
      if (!prev[subcatId]) return prev;
      return {
        ...prev,
        [subcatId]: {
          ...prev[subcatId],
          discountPercentage: val,
        },
      };
    });
  };

  // Bundle Original Total for Preview
  const bundleOriginalTotal = useMemo(() => {
    if (offerType !== 'BUNDLE') return 0;
    let sum = 0;
    Object.values(selectedProductTargets).forEach((target) => {
      const product = products.find(
        (p) => parseInt(p.id.replace(/\D/g, ''), 10) === target.productId
      );
      if (product) {
        if (target.sizeId !== null && product.sizes) {
          const sizeObj = product.sizes.find(
            (s) => parseInt(s.id.replace(/\D/g, ''), 10) === target.sizeId
          );
          const price = sizeObj?.originalPrice ?? sizeObj?.price ?? product.price ?? 0;
          sum += price * (target.quantity || 1);
        } else {
          const price = product.originalPrice ?? product.price ?? 0;
          sum += price * (target.quantity || 1);
        }
      }
    });
    return sum;
  }, [selectedProductTargets, products, offerType]);

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerName.trim()) {
      setFormError('اسم العرض الترويجي مطلوب.');
      return;
    }

    if (offerType === 'PERCENTAGE') {
      if (targetType === 'PRODUCTS') {
        const targetList = Object.values(selectedProductTargets);
        if (targetList.length === 0) {
          setFormError('يرجى اختيار منتج واحد على الأقل ينطبق عليه هذا العرض.');
          return;
        }
      } else if (targetType === 'SUBCATEGORIES') {
        const subcatList = Object.values(selectedSubcategories);
        if (subcatList.length === 0) {
          setFormError('يرجى اختيار قسم فرعي واحد على الأقل لتطبيق الخصم عليه.');
          return;
        }
      } else {
        setFormError('العروض على مستوى الأقسام الرئيسية غير مدعومة. يرجى اختيار أقسام فرعية أو منتجات محددة.');
        return;
      }
    }

    if (offerType === 'BUNDLE' && (!bundlePriceValue || Number(bundlePriceValue) <= 0)) {
      setFormError('يرجى تحديد السعر الإجمالي للباقة بالجنيه.');
      return;
    }

    if (startsAt && !isValidDateOnlyString(startsAt)) {
      setFormError('تاريخ بدء العرض غير صالح.');
      return;
    }

    if (endsAt && !isValidDateOnlyString(endsAt)) {
      setFormError('تاريخ انتهاء العرض غير صالح.');
      return;
    }

    if (startsAt && endsAt && endsAt < startsAt) {
      setFormError('تاريخ انتهاء العرض لا يمكن أن يكون قبل تاريخ البدء.');
      return;
    }

    const resolvedStartsAt =
      editingOfferId && originalDates && startsAt === originalDates.startsAtDate
        ? originalDates.startsAtRaw
        : startsAt
        ? businessStartOfDayIso(startsAt)
        : null;

    const resolvedEndsAt =
      editingOfferId && originalDates && endsAt === originalDates.endsAtDate
        ? originalDates.endsAtRaw
        : endsAt
        ? businessEndOfDayIso(endsAt)
        : null;

    const trimmedTitle = offerName.trim();
    const productTargetList = Object.values(selectedProductTargets);
    const subcategoryTargetList = Object.values(selectedSubcategories);

    const payload: OfferCreateRequest = {
      name: trimmedTitle,
      name_ar: trimmedTitle,
      name_en: trimmedTitle,
      offer_type: offerType,
      target_type: offerType === 'PERCENTAGE' ? (targetType === 'SUBCATEGORIES' ? 'SUBCATEGORIES' : 'PRODUCTS') : 'PRODUCTS',
      percentage: offerType === 'PERCENTAGE' ? Number(percentageValue) : null,
      bundle_price: offerType === 'BUNDLE' ? Number(bundlePriceValue) : null,
      starts_at: resolvedStartsAt,
      ends_at: resolvedEndsAt,
      is_active: isActive,
    };

    if (offerType === 'PERCENTAGE') {
      if (targetType === 'PRODUCTS') {
        payload.products = productTargetList.map((t) => ({
          product_id: t.productId,
          size_id: t.sizeId,
          quantity: 1,
          discount_percentage: t.discountPercentage ? Number(t.discountPercentage) : undefined,
        }));
        payload.offer_products = payload.products;
      } else if (targetType === 'SUBCATEGORIES') {
        payload.subcategories = subcategoryTargetList.map((sc) => ({
          subcategory_id: sc.subcategoryId,
          discount_percentage: sc.discountPercentage ? Number(sc.discountPercentage) : undefined,
        }));
        payload.offer_subcategories = payload.subcategories;
      }
    } else {
      // BUNDLE
      payload.products = productTargetList.map((t) => ({
        product_id: t.productId,
        size_id: t.sizeId,
        quantity: t.quantity || 1,
      }));
      payload.offer_products = payload.products;
    }

    setIsSaving(true);
    setFormError(null);
    try {
      await onSaveOffer(payload, editingOfferId || undefined);
      setIsModalOpen(false);
    } catch (err: any) {
      setFormError(err?.message || 'تعذر حفظ العرض');
    } finally {
      setIsSaving(false);
    }
  };

  const selectedTargetsCount = Object.keys(selectedProductTargets).length;
  const selectedCategoriesCount = Object.keys(selectedCategories).length;
  const selectedSubcategoriesCount = Object.keys(selectedSubcategories).length;

  const statusCounts = useMemo(() => {
    const counts: Record<OfferScheduleStatus, number> = {
      ACTIVE: 0,
      SCHEDULED: 0,
      EXPIRED: 0,
      DISABLED: 0,
    };
    (offers || []).forEach((offer) => {
      const st = getOfferScheduleStatus(offer);
      counts[st] += 1;
    });
    return counts;
  }, [offers]);

  const filteredOffers = useMemo(() => {
    if (statusFilter === 'ALL') return offers || [];
    return (offers || []).filter((offer) => getOfferScheduleStatus(offer) === statusFilter);
  }, [offers, statusFilter]);

  const previewScheduleStatus: OfferScheduleStatus = useMemo(() => {
    if (!isActive) return 'DISABLED';
    const draftStartsAt =
      editingOfferId && originalDates && startsAt === originalDates.startsAtDate
        ? originalDates.startsAtRaw
        : startsAt
        ? businessStartOfDayIso(startsAt)
        : null;
    const draftEndsAt =
      editingOfferId && originalDates && endsAt === originalDates.endsAtDate
        ? originalDates.endsAtRaw
        : endsAt
        ? businessEndOfDayIso(endsAt)
        : null;
    return getOfferScheduleStatus({
      id: editingOfferId || 0,
      name: offerName,
      offer_type: offerType,
      percentage: null,
      bundle_price: null,
      products: [],
      starts_at: draftStartsAt,
      ends_at: draftEndsAt,
      is_active: isActive,
    });
  }, [isActive, startsAt, endsAt, editingOfferId, originalDates, offerName, offerType]);

  const getStatusBadgeMeta = (scheduleStatus: OfferScheduleStatus) => {
    switch (scheduleStatus) {
      case 'ACTIVE':
        return {
          label: 'نشط الآن',
          badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
          barClass: 'bg-emerald-600',
        };
      case 'SCHEDULED':
        return {
          label: 'مجدول (قادم)',
          badgeClass: 'bg-sky-50 text-sky-700 border border-sky-200',
          barClass: 'bg-sky-500',
        };
      case 'EXPIRED':
        return {
          label: 'منتهي الصلاحية',
          badgeClass: 'bg-rose-50 text-rose-700 border border-rose-200',
          barClass: 'bg-rose-400',
        };
      case 'DISABLED':
      default:
        return {
          label: 'معطّل',
          badgeClass: 'bg-gray-100 text-gray-600 border border-gray-200',
          barClass: 'bg-gray-300',
        };
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#EAE3D8]">
        <div>
          <h2 className="text-xl font-black text-[#241710] flex items-center gap-2">
            <Tag className="w-5 h-5 text-amber-700" />
            <span>إدارة العروض والتخفيضات (Promotions & Offers)</span>
          </h2>
          <p className="text-xs text-[#736B63] mt-1">
            أنشئ وأدر حملات الخصومات على أقسام كاملة، أو فئات فرعية محددة، أو منتجات مختارة بنسب خصم مخصصة ومستقلة.
          </p>
        </div>
        <button
          onClick={handleOpenAdd}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#241710] hover:bg-[#3D291D] text-[#FAF5EB] text-xs font-bold transition-all shadow-sm shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>إنشاء عرض ترويجي جديد</span>
        </button>
      </div>

      {/* Status Filter Pills */}
      {!isLoading && offers.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'ALL', label: `الكل (${offers.length})` },
              { id: 'ACTIVE', label: `نشط (${statusCounts.ACTIVE})` },
              { id: 'SCHEDULED', label: `مجدول (${statusCounts.SCHEDULED})` },
              { id: 'EXPIRED', label: `منتهي (${statusCounts.EXPIRED})` },
              { id: 'DISABLED', label: `معطّل (${statusCounts.DISABLED})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                statusFilter === tab.id
                  ? 'bg-[#241710] text-[#FAF5EB] shadow-xs'
                  : 'bg-white border border-[#EAE3D8] text-[#736B63] hover:text-[#241710] hover:bg-[#FAF8F5]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* Offers Cards Grid */}
      {isLoading ? (
        <div className="p-12 text-center text-xs text-[#736B63]">
          جاري تحميل العروض الترويجية...
        </div>
      ) : offers.length === 0 ? (
        <div className="p-12 rounded-2xl border border-dashed border-[#D2C5B3] bg-[#FAF8F5] text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-700 mx-auto flex items-center justify-center">
            <Tag className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-black text-[#241710]">لا توجد عروض ترويجية حالياً</h3>
          <p className="text-xs text-[#736B63] max-w-md mx-auto">
            ابدأ بإنشاء عرضك الأول لتقديم تخفيضات جذابة على الأقسام أو المنتجات لعملائك.
          </p>
          <button
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>إنشاء عرض ترويجي</span>
          </button>
        </div>
      ) : filteredOffers.length === 0 ? (
        <div className="p-10 rounded-2xl border border-dashed border-[#D2C5B3] bg-[#FAF8F5] text-center space-y-2">
          <p className="text-sm font-bold text-[#241710]">لا توجد عروض مطابقة لهذا التصنيف</p>
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className="text-xs font-bold text-amber-700 hover:underline"
          >
            عرض جميع العروض
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredOffers.map((offer) => {
            const isBundle = offer.offer_type === 'BUNDLE';
            const offerProds = offer.products || (offer as any).offer_products || [];
            const offerCats = offer.offer_categories || (offer as any).categories || [];
            const offerSubcats = offer.offer_subcategories || (offer as any).subcategories || [];

            const isCatTarget = offer.target_type === 'CATEGORIES' || offerCats.length > 0;
            const isSubcatTarget = offer.target_type === 'SUBCATEGORIES' || offerSubcats.length > 0;
            const scheduleStatus = getOfferScheduleStatus(offer);
            const statusMeta = getStatusBadgeMeta(scheduleStatus);

            return (
              <div
                key={offer.id}
                className="rounded-2xl border border-[#EAE3D8] bg-white p-5 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow relative overflow-hidden"
              >
                {/* Status indicator bar */}
                <div
                  className={`absolute top-0 inset-x-0 h-1.5 ${
                    scheduleStatus === 'ACTIVE'
                      ? isBundle
                        ? 'bg-purple-600'
                        : 'bg-amber-600'
                      : statusMeta.barClass
                  }`}
                />

                <div className="space-y-3 pt-1">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-0.5 rounded-full ${
                        isBundle
                          ? 'bg-purple-50 text-purple-700 border border-purple-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      {isBundle ? (
                        <>
                          <Package className="w-3 h-3" />
                          <span>باقة منتجات</span>
                        </>
                      ) : (
                        <>
                          <Percent className="w-3 h-3" />
                          <span>خصم مئوي</span>
                        </>
                      )}
                    </span>

                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-black text-[#241710]">
                      {offer.name_ar || offer.name || offer.name_en}
                    </h3>
                    {offer.name_en && offer.name_ar && offer.name_en !== offer.name_ar && (
                      <p className="text-[11px] text-[#8C7A6B]">{offer.name_en}</p>
                    )}
                  </div>

                  {/* Discount / Pricing Value */}
                  <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE3D8] flex items-center justify-between">
                    <span className="text-xs text-[#736B63] font-bold">
                      {isBundle ? 'سعر الباقة الموحد:' : 'نسبة الخصم:'}
                    </span>
                    <span
                      className={`text-base font-black ${
                        isBundle ? 'text-purple-700' : 'text-amber-800'
                      }`}
                    >
                      {isBundle
                        ? `${Number(offer.bundle_price).toLocaleString('ar-EG')} ج.م`
                        : `${offer.percentage}%`}
                    </span>
                  </div>

                  {/* Target Description */}
                  <div className="text-xs space-y-1.5 pt-1">
                    <div className="flex items-center gap-1.5 text-[#594B3F] font-bold text-[11px]">
                      {isCatTarget ? (
                        <>
                          <Folder className="w-3.5 h-3.5 text-amber-700" />
                          <span>استهداف أقسام رئيسية:</span>
                          <span className="text-[#241710] font-black">{offerCats.length} قسم</span>
                        </>
                      ) : isSubcatTarget ? (
                        <>
                          <FolderTree className="w-3.5 h-3.5 text-amber-700" />
                          <span>استهداف أقسام فرعية:</span>
                          <span className="text-[#241710] font-black">{offerSubcats.length} قسم فرعي</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="w-3.5 h-3.5 text-amber-700" />
                          <span>استهداف منتجات محددة:</span>
                          <span className="text-[#241710] font-black">{offerProds.length} عنصر</span>
                        </>
                      )}
                    </div>

                    {/* Quick list of targets */}
                    <div className="text-[11px] text-[#736B63] line-clamp-2">
                      {isCatTarget &&
                        offerCats
                          .map((c: any) => c.name_ar || c.category_name_ar || `قسم #${c.category_id}`)
                          .join(' ، ')}
                      {isSubcatTarget &&
                        offerSubcats
                          .map(
                            (sc: any) =>
                              sc.name_ar || sc.subcategory_name_ar || `قسم فرعي #${sc.subcategory_id}`
                          )
                          .join(' ، ')}
                      {!isCatTarget && !isSubcatTarget && (
                        <span>
                          مطبق على {offerProds.length} منتج ومقاس مع خصومات مستقلة لكل منتج.
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Dates */}
                  {(offer.starts_at || offer.ends_at) && (
                    <div className="flex items-center gap-1.5 text-[10px] text-[#8C7A6B] pt-2 border-t border-[#EAE3D8]">
                      <Calendar className="w-3 h-3 shrink-0" />
                      <span>
                        {offer.starts_at ? formatOfferDate(offer.starts_at, 'ar-EG') : 'الآن'}{' '}
                        —{' '}
                        {offer.ends_at
                          ? formatOfferDate(offer.ends_at, 'ar-EG')
                          : 'مستمر'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="pt-4 mt-3 border-t border-[#EAE3D8] flex items-center justify-end gap-2">
                  <button
                    onClick={() => handleOpenEdit(offer)}
                    className="p-2 rounded-lg text-[#736B63] hover:text-[#241710] hover:bg-[#F5EFE6] transition-colors"
                    title="تعديل العرض"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() =>
                      onRequestDeleteConfirm(
                        'حذف العرض الترويجي',
                        `هل أنت متأكد من حذف العرض "${offer.name_ar || offer.name}"؟`,
                        () => onDeleteOffer(offer.id)
                      )
                    }
                    className="p-2 rounded-lg text-rose-600 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                    title="حذف العرض"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE / EDIT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="relative w-full max-w-4xl max-h-[92vh] bg-white rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-[#D2C5B3]">
            {/* Modal Header */}
            <div className="p-5 border-b border-[#EAE3D8] flex items-center justify-between bg-[#FAF8F5]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-100/80 text-amber-800 flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-[#241710]">
                    {editingOfferId ? 'تعديل العرض الترويجي' : 'إنشاء عرض ترويجي جديد'}
                  </h3>
                  <p className="text-xs text-[#736B63]">
                    خصص طريقة الاستهداف، ونسب الخصم، وموعد سريان العرض.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-black/5 flex items-center justify-center text-[#736B63]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
              {formError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Offer Basic Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                <div className="space-y-1.5 flex flex-col justify-between">
                  <label className="block text-xs font-bold text-[#241710]">
                    اسم العرض الترويجي <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={offerName}
                    onChange={(e) => setOfferName(e.target.value)}
                    placeholder="مثال: تخفيضات الربيع - قسم الكلاسيك 30%"
                    className="w-full text-xs px-3.5 py-3 rounded-xl border border-[#EAE3D8] bg-[#FAF8F5] text-[#241710] font-bold focus:outline-none focus:border-[#241710] min-h-[44px]"
                    required
                  />
                </div>

                <div className="space-y-1.5 flex flex-col justify-between">
                  <span id="offer-status-toggle-label" className="block text-xs font-bold text-[#241710]">
                    حالة العرض (التفعيل اليدوي)
                  </span>
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-[#EAE3D8] bg-[#FAF8F5] min-h-[44px]">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-black ${
                            isActive
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : 'bg-stone-200 text-stone-700 border border-stone-300'
                          }`}
                        >
                          {isActive ? 'مفعّل (ON)' : 'معطّل (OFF)'}
                        </span>
                        {isActive && previewScheduleStatus === 'SCHEDULED' && (
                          <span className="text-[10px] font-bold text-sky-700">مجدول</span>
                        )}
                        {isActive && previewScheduleStatus === 'EXPIRED' && (
                          <span className="text-[10px] font-bold text-rose-700">منتهي التاريخ</span>
                        )}
                      </div>
                      <p className="text-[10px] text-[#736B63] mt-0.5 truncate">
                        {!isActive
                          ? 'العرض متوقف يدوياً ولن يظهر للعملاء'
                          : previewScheduleStatus === 'SCHEDULED'
                          ? 'سيتم تطبيقه تلقائياً عند حلول تاريخ البدء'
                          : previewScheduleStatus === 'EXPIRED'
                          ? 'تاريخ الانتهاء منقضي حالياً'
                          : 'العرض مفعّل ومطبق خلال فترة الصلاحية'}
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={isActive}
                      aria-labelledby="offer-status-toggle-label"
                      onClick={() => setIsActive((prev) => !prev)}
                      dir="ltr"
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 ${
                        isActive ? 'bg-amber-600' : 'bg-stone-300'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition-transform duration-200 ${
                          isActive ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>

              {/* Offer Type Selection (Percentage vs Bundle) */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#241710]">نوع العرض</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setOfferType('PERCENTAGE')}
                    className={`p-3.5 rounded-2xl border text-start flex items-center gap-3 transition-all ${
                      offerType === 'PERCENTAGE'
                        ? 'border-amber-600 bg-amber-50/60 ring-2 ring-amber-600/20'
                        : 'border-[#EAE3D8] bg-white hover:bg-[#FAF8F5]'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        offerType === 'PERCENTAGE'
                          ? 'bg-amber-600 text-white'
                          : 'bg-[#FAF8F5] text-[#736B63]'
                      }`}
                    >
                      <Percent className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-black text-[#241710]">خصم بالنسبة المئوية (%)</div>
                      <div className="text-[10px] text-[#736B63]">
                        خصم مئوي على أقسام، فئات، أو منتجات مختارة
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOfferType('BUNDLE');
                      setTargetType('PRODUCTS');
                    }}
                    className={`p-3.5 rounded-2xl border text-start flex items-center gap-3 transition-all ${
                      offerType === 'BUNDLE'
                        ? 'border-purple-600 bg-purple-50/60 ring-2 ring-purple-600/20'
                        : 'border-[#EAE3D8] bg-white hover:bg-[#FAF8F5]'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        offerType === 'BUNDLE'
                          ? 'bg-purple-600 text-white'
                          : 'bg-[#FAF8F5] text-[#736B63]'
                      }`}
                    >
                      <Package className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-black text-[#241710]">باقة منتجات بسعر موحد</div>
                      <div className="text-[10px] text-[#736B63]">
                        مجموعة منتجات محددة تُباع معاً بسعر إجمالي ثابت
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Pricing Values */}
              {offerType === 'PERCENTAGE' ? (
                <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-black text-[#241710]">
                        نسبة الخصم الافتراضية للعرض (%)
                      </div>
                      <div className="text-[11px] text-[#736B63]">
                        تُطبق تلقائياً على العناصر المستهدفة ويمكنك تخصيص نسبة مختلفة لكل منتج بالأسفل.
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="relative w-28">
                        <input
                          type="number"
                          min="1"
                          max="100"
                          step="0.01"
                          value={percentageValue}
                          onChange={(e) => setPercentageValue(e.target.value)}
                          className="w-full text-sm font-black px-3 py-2 text-center rounded-xl border border-amber-300 bg-white text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                        <span className="absolute end-3 top-1/2 -translate-y-1/2 text-xs font-bold text-amber-700">
                          %
                        </span>
                      </div>
                      {targetType === 'PRODUCTS' && selectedTargetsCount > 0 && (
                        <button
                          type="button"
                          onClick={handleApplyDefaultDiscountToAllProducts}
                          className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold shadow-xs whitespace-nowrap transition-all"
                        >
                          تطبيق على الكل
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-200 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-black text-[#241710]">السعر الموحد للباقة بالجنيه</div>
                      <div className="text-[11px] text-[#736B63]">
                        السعر الذي يدفعه العميل عند اختيار وشراء هذه الباقة بالكامل
                      </div>
                    </div>
                    <div className="relative w-36">
                      <input
                        type="number"
                        min="1"
                        step="0.01"
                        value={bundlePriceValue}
                        onChange={(e) => setBundlePriceValue(e.target.value)}
                        className="w-full text-sm font-black px-3 py-2 text-center rounded-xl border border-purple-300 bg-white text-purple-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                      <span className="absolute end-3 top-1/2 -translate-y-1/2 text-xs font-bold text-purple-700">
                        ج.م
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* TARGETING SELECTION TABS (When PERCENTAGE offer) */}
              {offerType === 'PERCENTAGE' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-black text-[#241710]">
                      طريقة استهداف الخصم (Promotion Targeting)
                    </label>
                    <span className="text-[11px] text-[#8C7A6B]">
                      اختر كيف يتم تطبيق هذا الخصم
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 p-1.5 bg-[#FAF8F5] rounded-2xl border border-[#EAE3D8]">
                    <button
                      type="button"
                      onClick={() => setTargetType('PRODUCTS')}
                      className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${
                        targetType === 'PRODUCTS'
                          ? 'bg-white text-amber-900 shadow-xs border border-amber-200'
                          : 'text-[#736B63] hover:text-[#241710]'
                      }`}
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>منتجات محددة ({selectedTargetsCount})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTargetType('SUBCATEGORIES')}
                      className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${
                        targetType === 'SUBCATEGORIES'
                          ? 'bg-white text-amber-900 shadow-xs border border-amber-200'
                          : 'text-[#736B63] hover:text-[#241710]'
                      }`}
                    >
                      <FolderTree className="w-3.5 h-3.5" />
                      <span>أقسام فرعية ({selectedSubcategoriesCount})</span>
                    </button>
                  </div>
                </div>
              )}

              {/* VIEW 2: SUBCATEGORIES TARGETING */}
              {offerType === 'PERCENTAGE' && targetType === 'SUBCATEGORIES' && (
                <div className="space-y-3 p-4 rounded-2xl border border-[#EAE3D8] bg-[#FCFBF9]">
                  <div className="flex items-center justify-between pb-2 border-b border-[#EAE3D8]">
                    <div className="text-xs font-black text-[#241710] flex items-center gap-2">
                      <FolderTree className="w-4 h-4 text-amber-700" />
                      <span>اختر الأقسام الفرعية المستهدفة بالخصم:</span>
                    </div>
                    <span className="text-[11px] text-amber-800 font-bold">
                      تم اختيار {selectedSubcategoriesCount} قسم فرعي
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto pt-1">
                    {subcategories.map((subcat: any) => {
                      const scId = Number(subcat.id);
                      const isSelected = Boolean(selectedSubcategories[scId]);
                      const pCount = productCountBySubcategory[scId] || 0;
                      const subcatDiscount =
                        selectedSubcategories[scId]?.discountPercentage || percentageValue;

                      const parentCat = categories.find(
                        (c: any) => String(c.id) === String(subcat.category_id || subcat.category)
                      );

                      return (
                        <div
                          key={subcat.id}
                          onClick={() => handleToggleSubcategory(scId, subcat.category_id)}
                          className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between gap-3 ${
                            isSelected
                              ? 'border-amber-500 bg-amber-50/80 ring-2 ring-amber-500/20'
                              : 'border-[#EAE3D8] bg-white hover:bg-[#FAF8F5]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => {}}
                              className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                            />
                            {subcat.image && (
                              <div className="w-10 h-10 rounded-lg overflow-hidden bg-gray-100 shrink-0 border border-[#EAE3D8]">
                                <Image
                                  src={subcat.image}
                                  alt={subcat.name_ar || subcat.name || ''}
                                  width={40}
                                  height={40}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="text-xs font-black text-[#241710] truncate">
                                {subcat.name_ar || subcat.name}
                              </div>
                              <div className="text-[10px] text-[#8C7A6B]">
                                {parentCat?.name_ar || parentCat?.name} · {pCount} منتج
                              </div>
                            </div>
                          </div>

                          {isSelected && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center gap-1.5 shrink-0 bg-white px-2.5 py-1 rounded-lg border border-amber-200"
                            >
                              <span className="text-[10px] font-bold text-amber-900">الخصم:</span>
                              <input
                                type="number"
                                min="1"
                                max="100"
                                value={subcatDiscount}
                                onChange={(e) =>
                                  handleUpdateSubcategoryDiscount(scId, e.target.value)
                                }
                                className="w-12 text-xs font-bold text-center text-amber-900 bg-amber-50 rounded px-1 py-0.5 border border-amber-300"
                              />
                              <span className="text-[10px] font-bold text-amber-700">%</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* VIEW 3: INDIVIDUALLY SELECTED PRODUCTS TARGETING (AND BUNDLE) */}
              {(offerType === 'BUNDLE' || targetType === 'PRODUCTS') && (
                <div className="space-y-4">
                  {/* Selected Products Tray (Special focus on independent discount configs & live previews) */}
                  {selectedTargetsCount > 0 && (
                    <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-xs font-black text-amber-950">
                          <ShoppingBag className="w-4 h-4 text-amber-700" />
                          <span>
                            المنتجات المحددة في هذا العرض ({selectedTargetsCount} عنصر مختار):
                          </span>
                        </div>
                        <span className="text-[10px] text-amber-800">
                          يمكنك تحديد نسبة خصم مستقلة لكل منتج أدناه
                        </span>
                      </div>

                      <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                        {Object.entries(selectedProductTargets).map(([key, target]) => {
                          const product = products.find(
                            (p) => parseInt(p.id.replace(/\D/g, ''), 10) === target.productId
                          );
                          if (!product) return null;

                          const sizeObj =
                            target.sizeId !== null && product.sizes
                              ? product.sizes.find(
                                  (s) => parseInt(s.id.replace(/\D/g, ''), 10) === target.sizeId
                                )
                              : null;

                          const basePrice =
                            sizeObj?.originalPrice ?? sizeObj?.price ?? product.price ?? 0;
                          const effectiveDiscount = Number(
                            target.discountPercentage || percentageValue
                          );
                          const discountAmount = Math.round((basePrice * effectiveDiscount) / 100);
                          const discountedPrice = Math.max(0, basePrice - discountAmount);

                          const imgUrl = product.images?.[0];

                          return (
                            <div
                              key={key}
                              className="p-3 bg-white rounded-xl border border-amber-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-12 h-12 rounded-lg bg-gray-100 overflow-hidden shrink-0 border border-[#EAE3D8]">
                                  {imgUrl ? (
                                    <Image
                                      src={imgUrl}
                                      alt={product.name_ar || product.name || ''}
                                      width={48}
                                      height={48}
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center text-gray-400">
                                      <ShoppingBag className="w-5 h-5" />
                                    </div>
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-black text-[#241710] truncate">
                                    {product.name_ar || product.name}
                                  </div>
                                  <div className="text-[10px] text-[#8C7A6B] flex items-center gap-2">
                                    {sizeObj && (
                                      <span>
                                        مقاس:{' '}
                                        {sizeObj.width && sizeObj.length
                                          ? `${sizeObj.width} × ${sizeObj.length} سم`
                                          : sizeObj.name}
                                      </span>
                                    )}
                                    <span>
                                      السعر الأصلي:{' '}
                                      <strong className="text-[#241710]">
                                        {basePrice.toLocaleString('ar-EG')} ج.م
                                      </strong>
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* Price Preview & Individual Discount Percentage Input */}
                              <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                                {offerType === 'PERCENTAGE' && (
                                  <>
                                    {/* Live Price Preview */}
                                    <div className="text-end">
                                      <div className="text-[10px] text-gray-500 font-medium">السعر بعد الخصم:</div>
                                      <div className="text-xs font-black text-amber-800 flex items-center gap-1.5 justify-end">
                                        <span className="text-[10px] text-gray-400 line-through">
                                          {basePrice.toLocaleString('ar-EG')}
                                        </span>
                                        <span className="text-sm font-black text-emerald-800">
                                          {discountedPrice.toLocaleString('ar-EG')} ج.م
                                        </span>
                                      </div>
                                      <div className="text-[10px] text-emerald-700 font-bold">
                                        (توفير {discountAmount.toLocaleString('ar-EG')} ج.م)
                                      </div>
                                    </div>

                                    {/* Custom % Input */}
                                    <div className="flex items-center gap-1 bg-[#FAF8F5] px-2 py-1 rounded-xl border border-[#EAE3D8]">
                                      <span className="text-[10px] font-bold text-[#736B63]">
                                        الخصم:
                                      </span>
                                      <input
                                        type="number"
                                        min="1"
                                        max="100"
                                        step="0.01"
                                        value={target.discountPercentage || percentageValue}
                                        onChange={(e) =>
                                          handleUpdateProductDiscount(key, e.target.value)
                                        }
                                        className="w-12 text-xs font-black text-center text-amber-900 bg-white rounded px-1 py-0.5 border border-amber-300 focus:outline-none focus:ring-1 focus:ring-amber-500"
                                      />
                                      <span className="text-xs font-bold text-amber-700">%</span>
                                    </div>
                                  </>
                                )}

                                {offerType === 'BUNDLE' && (
                                  <div className="flex items-center gap-2 bg-[#FAF8F5] px-2 py-1 rounded-xl border border-[#EAE3D8]">
                                    <span className="text-[10px] font-bold text-purple-900">
                                      الكمية بالباقة:
                                    </span>
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleUpdateQuantity(
                                            target.productId,
                                            target.sizeId || 0,
                                            -1
                                          )
                                        }
                                        disabled={target.quantity <= 1}
                                        className="w-5 h-5 rounded bg-white text-purple-900 flex items-center justify-center font-bold border border-purple-200 disabled:opacity-40"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <span className="w-5 text-center text-xs font-black text-[#241710]">
                                        {target.quantity}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleUpdateQuantity(
                                            target.productId,
                                            target.sizeId || 0,
                                            1
                                          )
                                        }
                                        className="w-5 h-5 rounded bg-white text-purple-900 flex items-center justify-center font-bold border border-purple-200"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </div>
                                )}

                                <button
                                  type="button"
                                  onClick={() => handleRemoveTarget(key)}
                                  className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                                  title="إزالة من العرض"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Searchable Product Browser */}
                  <div className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <label className="block text-xs font-black text-[#241710]">
                        تصفح وإضافة المنتجات إلى العرض:
                      </label>
                      <div className="flex items-center gap-2">
                        {/* Category filter dropdown */}
                        <select
                          value={filterCategory}
                          onChange={(e) => setFilterCategory(e.target.value)}
                          className="text-xs px-2.5 py-1.5 rounded-xl border border-[#EAE3D8] bg-[#FAF8F5] text-[#241710] font-bold focus:outline-none"
                        >
                          <option value="all">جميع الأقسام</option>
                          {categories.map((c: any) => (
                            <option key={c.id} value={String(c.id)}>
                              {c.name_ar || c.name}
                            </option>
                          ))}
                        </select>

                        {/* Search input */}
                        <div className="relative w-48 sm:w-60">
                          <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="بحث بالاسم أو الكود..."
                            className="w-full text-xs ps-8 pe-3 py-1.5 rounded-xl border border-[#EAE3D8] bg-[#FAF8F5] text-[#241710] focus:outline-none"
                          />
                          <Search className="w-3.5 h-3.5 text-[#8C7A6B] absolute start-2.5 top-1/2 -translate-y-1/2" />
                        </div>
                      </div>
                    </div>

                    {/* Products Grid / List */}
                    <div className="border border-[#EAE3D8] rounded-2xl overflow-hidden divide-y divide-[#EAE3D8] max-h-72 overflow-y-auto bg-white">
                      {filteredProducts.length === 0 ? (
                        <div className="p-8 text-center text-xs text-[#8C7A6B]">
                          لا توجد منتجات تطابق البحث
                        </div>
                      ) : (
                        filteredProducts.map((product) => {
                          const pId = parseInt(product.id.replace(/\D/g, ''), 10);
                          const hasSizes = product.sizes && product.sizes.length > 0;
                          const isFullySelected = hasSizes
                            ? product.sizes!.every((s) => {
                                const sId = parseInt(s.id.replace(/\D/g, ''), 10);
                                return Boolean(selectedProductTargets[`${pId}_${sId}`]);
                              })
                            : Boolean(selectedProductTargets[`${pId}_null`]);

                          const isPartiallySelected =
                            hasSizes &&
                            !isFullySelected &&
                            product.sizes!.some((s) => {
                              const sId = parseInt(s.id.replace(/\D/g, ''), 10);
                              return Boolean(selectedProductTargets[`${pId}_${sId}`]);
                            });

                          const imgUrl = product.images?.[0];

                          return (
                            <div key={product.id} className="p-3 hover:bg-[#FAF8F5] transition-colors">
                              <div className="flex items-center justify-between gap-3">
                                <div
                                  onClick={() => handleToggleProduct(product)}
                                  className="flex items-center gap-3 cursor-pointer select-none min-w-0 grow"
                                >
                                  <input
                                    type="checkbox"
                                    checked={isFullySelected}
                                    ref={(el) => {
                                      if (el) el.indeterminate = Boolean(isPartiallySelected);
                                    }}
                                    onChange={() => {}}
                                    className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                                  />
                                  <div className="w-10 h-10 rounded-lg overflow-hidden bg-gray-100 shrink-0 border border-[#EAE3D8]">
                                    {imgUrl ? (
                                      <Image
                                        src={imgUrl}
                                        alt={product.name_ar || product.name || ''}
                                        width={40}
                                        height={40}
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center text-gray-400">
                                        <ShoppingBag className="w-4 h-4" />
                                      </div>
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-xs font-black text-[#241710] truncate">
                                      {product.name_ar || product.name}
                                    </div>
                                    <div className="text-[10px] text-[#8C7A6B]">
                                      يبدأ من {(product.price || 0).toLocaleString('ar-EG')} ج.م
                                      {hasSizes && ` · ${product.sizes!.length} مقاسات`}
                                    </div>
                                  </div>
                                </div>

                                {hasSizes ? (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleAllSizesForProduct(product)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 ${
                                      isFullySelected
                                        ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                                        : 'bg-[#241710] text-[#FAF5EB] hover:bg-[#3D291D]'
                                    }`}
                                  >
                                    {isFullySelected ? 'إلغاء تحديد الكل' : 'تحديد كل المقاسات'}
                                  </button>
                                ) : (
                                  <div className="flex items-center gap-2">
                                    <span className="text-[10px] text-gray-400">لا توجد مقاسات مسجلة لهذا المنتج</span>
                                    <button
                                      type="button"
                                      onClick={() => handleToggleProduct(product)}
                                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 ${
                                        isFullySelected
                                          ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                                          : 'bg-[#241710] text-[#FAF5EB] hover:bg-[#3D291D]'
                                      }`}
                                    >
                                      {isFullySelected ? 'إلغاء التحديد' : 'تحديد المنتج'}
                                    </button>
                                  </div>
                                )}
                              </div>

                              {/* Individual sizes accordion if product has sizes */}
                              {hasSizes && (
                                <div className="mt-2.5 pt-2 border-t border-[#EAE3D8]/60 ps-8 flex flex-wrap gap-2">
                                  {product.sizes!.map((s) => {
                                    const sId = parseInt(s.id.replace(/\D/g, ''), 10);
                                    const isSizeSelected = Boolean(
                                      selectedProductTargets[`${pId}_${sId}`]
                                    );
                                    const sizePrice = s.originalPrice ?? s.price;

                                    return (
                                      <button
                                        key={s.id}
                                        type="button"
                                        onClick={() => handleToggleSize(pId, sId)}
                                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all flex items-center gap-1.5 ${
                                          isSizeSelected
                                            ? 'bg-amber-100 border-amber-300 text-amber-900'
                                            : 'bg-white border-[#EAE3D8] text-[#736B63] hover:border-[#241710]'
                                        }`}
                                      >
                                        <span>
                                          {s.width && s.length ? `${s.width}×${s.length}` : s.name}
                                        </span>
                                        {sizePrice && (
                                          <span className="text-[10px] font-normal text-[#8C7A6B]">
                                            ({sizePrice.toLocaleString('ar-EG')} ج.م)
                                          </span>
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* DATES */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#241710]">
                    تاريخ بدء العرض (بتوقيت القاهرة)
                  </label>
                  <input
                    type="date"
                    value={startsAt}
                    max={endsAt || undefined}
                    onChange={(e) => setStartsAt(e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-[#EAE3D8] bg-[#FAF8F5] text-[#241710] font-bold focus:outline-none focus:border-[#241710] min-h-[42px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#241710]">
                    تاريخ انتهاء العرض (اختياري — ساري حتى نهاية اليوم)
                  </label>
                  <input
                    type="date"
                    value={endsAt}
                    min={startsAt || undefined}
                    onChange={(e) => setEndsAt(e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-[#EAE3D8] bg-[#FAF8F5] text-[#241710] font-bold focus:outline-none focus:border-[#241710] min-h-[42px]"
                  />
                </div>
              </div>

              {/* SUMMARY BEFORE SAVING */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-[#FAF8F5] to-[#F5EFE6] border border-[#D2C5B3] space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-black text-[#241710]">
                  <Sparkles className="w-4 h-4 text-amber-700" />
                  <span>ملخص الحملة الترويجية قبل الحفظ (Summary):</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
                  <div className="p-2.5 rounded-xl bg-white border border-[#EAE3D8]">
                    <div className="text-[10px] text-[#8C7A6B]">نوع الاستهداف</div>
                    <div className="font-black text-[#241710] mt-0.5">
                      {offerType === 'BUNDLE'
                        ? 'باقة منتجات'
                        : targetType === 'SUBCATEGORIES'
                        ? 'أقسام فرعية'
                        : 'منتجات محددة'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-[#EAE3D8]">
                    <div className="text-[10px] text-[#8C7A6B]">إجمالي العناصر</div>
                    <div className="font-black text-[#241710] mt-0.5">
                      {offerType === 'BUNDLE'
                        ? `${selectedTargetsCount} قطع بالباقة`
                        : targetType === 'SUBCATEGORIES'
                        ? `${selectedSubcategoriesCount} قسم فرعي`
                        : `${selectedTargetsCount} منتج مختار`}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-[#EAE3D8]">
                    <div className="text-[10px] text-[#8C7A6B]">الخصم / السعر</div>
                    <div className="font-black text-amber-800 mt-0.5">
                      {offerType === 'BUNDLE'
                        ? `${Number(bundlePriceValue).toLocaleString('ar-EG')} ج.م`
                        : `${percentageValue}%`}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-[#EAE3D8]">
                    <div className="text-[10px] text-[#8C7A6B]">الحالة الفعلية</div>
                    <div
                      className={`font-black mt-0.5 ${
                        previewScheduleStatus === 'ACTIVE'
                          ? 'text-emerald-700'
                          : previewScheduleStatus === 'SCHEDULED'
                          ? 'text-sky-700'
                          : previewScheduleStatus === 'EXPIRED'
                          ? 'text-rose-700'
                          : 'text-gray-500'
                      }`}
                    >
                      {getStatusBadgeMeta(previewScheduleStatus).label}
                    </div>
                  </div>
                </div>
              </div>

              {/* Form Action Buttons */}
              <div className="pt-4 border-t border-[#EAE3D8] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#736B63] hover:bg-[#F5EFE6] transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-6 py-2.5 rounded-xl bg-[#241710] hover:bg-[#3D291D] text-[#FAF5EB] text-xs font-bold shadow-md disabled:opacity-50 transition-all flex items-center gap-2"
                >
                  {isSaving ? (
                    <span>جاري الحفظ...</span>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>{editingOfferId ? 'تحديث وحفظ العرض' : 'إنشاء وحفظ العرض'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
