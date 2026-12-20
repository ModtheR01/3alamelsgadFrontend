'use client';

import React, { useState, useMemo } from 'react';
import {
  Sparkles,
  ArrowUp,
  ArrowDown,
  Plus,
  Trash2,
  Search,
  Save,
  RefreshCw,
  Package,
  Ruler,
  Check,
  AlertCircle,
  Filter,
  ListOrdered,
} from 'lucide-react';
import Image from '@/components/SafeImage';
import { Product, Category } from '@/types';
import { BackendSubcategory } from '@/types/category';
import { BackendNewArrivalItem, NewArrivalItemType, NewArrivalUpdateEntry } from '@/types/dashboard';
import { normalizeApiError } from '@/lib/api/errors';

interface NewArrivalsSectionProps {
  products: Product[];
  categories: Category[];
  subcategories: BackendSubcategory[];
  newArrivalEntries: BackendNewArrivalItem[];
  isLoading: boolean;
  error: string | null;
  onReload: () => Promise<void>;
  onSave: (entries: NewArrivalUpdateEntry[]) => Promise<void>;
}

function makeEntryKey(itemType: NewArrivalItemType, itemId: number | string): string {
  return `${itemType}:${itemId}`;
}

function toEntryFromProduct(product: Product): NewArrivalUpdateEntry | null {
  const numericId = Number(product.id);
  if (!Number.isInteger(numericId) || numericId <= 0) return null;
  return {
    item_type: product.isArawal ? 'arwal' : 'product',
    item_id: numericId,
  };
}

export default function NewArrivalsSection({
  products,
  categories,
  subcategories,
  newArrivalEntries,
  isLoading,
  error,
  onReload,
  onSave,
}: NewArrivalsSectionProps) {
  const [localDraftEntries, setLocalDraftEntries] = useState<NewArrivalUpdateEntry[] | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  // Catalog picker filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedType, setSelectedType] = useState<'ALL' | 'NORMAL' | 'ARWAL'>('ALL');

  const serverNormalizedEntries = useMemo<NewArrivalUpdateEntry[]>(
    () =>
      [...newArrivalEntries]
        .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
        .map((entry) => ({
          item_type: entry.item_type,
          item_id: Number(entry.item_id),
        }))
        .filter((e) => Number.isInteger(e.item_id) && e.item_id > 0),
    [newArrivalEntries]
  );

  const isDirty = localDraftEntries !== null;
  const draftEntries = localDraftEntries ?? serverNormalizedEntries;

  const activeCatalogProducts = useMemo(() => {
    return products.filter((p) => p.isPublished !== false && !(p as any).deleted_at);
  }, [products]);

  const productLookupByKey = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of activeCatalogProducts) {
      const entry = toEntryFromProduct(p);
      if (entry) {
        map.set(makeEntryKey(entry.item_type, entry.item_id), p);
      }
    }
    return map;
  }, [activeCatalogProducts]);

  const serverEntryByKey = useMemo(() => {
    const map = new Map<string, BackendNewArrivalItem>();
    for (const item of newArrivalEntries) {
      map.set(makeEntryKey(item.item_type, item.item_id), item);
    }
    return map;
  }, [newArrivalEntries]);

  const selectedIndexByKey = useMemo(() => {
    const map = new Map<string, number>();
    draftEntries.forEach((entry, idx) => {
      map.set(makeEntryKey(entry.item_type, entry.item_id), idx);
    });
    return map;
  }, [draftEntries]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeCatalogProducts.filter((p) => {
      const matchesSearch =
        !q ||
        (p.name_ar || p.name || '').toLowerCase().includes(q) ||
        (p.name_en || '').toLowerCase().includes(q) ||
        String(p.id).includes(q);
      const matchesCategory =
        selectedCategory === 'ALL' || String(p.categoryId) === String(selectedCategory);
      const matchesType =
        selectedType === 'ALL' ||
        (selectedType === 'ARWAL' && Boolean(p.isArawal)) ||
        (selectedType === 'NORMAL' && !p.isArawal);
      return matchesSearch && matchesCategory && matchesType;
    });
  }, [activeCatalogProducts, searchQuery, selectedCategory, selectedType]);

  const resolveDisplayMeta = (entry: NewArrivalUpdateEntry) => {
    const key = makeEntryKey(entry.item_type, entry.item_id);
    const matchedProduct = productLookupByKey.get(key);
    if (matchedProduct) {
      const cat = categories.find((c) => String(c.id) === String(matchedProduct.categoryId));
      const sub = subcategories.find(
        (s) => String(s.id) === String(matchedProduct.subcategoryIds?.[0])
      );
      return {
        nameAr: matchedProduct.name_ar || matchedProduct.name,
        nameEn: matchedProduct.name_en || '',
        image: matchedProduct.images?.[0] || null,
        price: matchedProduct.isArawal
          ? matchedProduct.arawalUnitPricePerMeter || matchedProduct.price
          : matchedProduct.price,
        isArwal: Boolean(matchedProduct.isArawal),
        categoryLabel: sub?.name_ar || cat?.name_ar || cat?.name || '',
        available: true,
      };
    }

    const serverItem = serverEntryByKey.get(key);
    const raw = entry.item_type === 'arwal' ? serverItem?.arwal : serverItem?.product;
    return {
      nameAr:
        raw?.name_ar ||
        raw?.name ||
        (entry.item_type === 'arwal' ? `أروال #${entry.item_id}` : `منتج #${entry.item_id}`),
      nameEn: raw?.name_en || '',
      image: raw?.primary_image?.image || raw?.images?.[0]?.image || null,
      price: Number(raw?.price_per_length ?? raw?.price ?? 0),
      isArwal: entry.item_type === 'arwal',
      categoryLabel: raw?.subcategory?.name_ar || '',
      available: Boolean(raw),
    };
  };

  const handleAddEntry = (product: Product) => {
    const entry = toEntryFromProduct(product);
    if (!entry) return;
    const key = makeEntryKey(entry.item_type, entry.item_id);
    if (selectedIndexByKey.has(key)) return;
    setLocalDraftEntries((prev) => [...(prev ?? serverNormalizedEntries), entry]);
    setSaveError(null);
    setSaveSuccess(null);
  };

  const handleRemoveEntry = (key: string) => {
    setLocalDraftEntries((prev) =>
      (prev ?? serverNormalizedEntries).filter(
        (item) => makeEntryKey(item.item_type, item.item_id) !== key
      )
    );
    setSaveError(null);
    setSaveSuccess(null);
  };

  const handleMoveEntry = (index: number, direction: -1 | 1) => {
    const current = localDraftEntries ?? serverNormalizedEntries;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= current.length) return;
    const next = [...current];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    setLocalDraftEntries(next);
    setSaveError(null);
    setSaveSuccess(null);
  };

  const handleResetDraft = async () => {
    setSaveError(null);
    setSaveSuccess(null);
    setLocalDraftEntries(null);
    await onReload();
  };

  const handleSave = async () => {
    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(null);
    try {
      await onSave(draftEntries);
      setLocalDraftEntries(null);
      setSaveSuccess('تم حفظ قائمة "وصل حديثاً" وترتيب العرض بنجاح وتحديث المتجر.');
    } catch (err: any) {
      setSaveError(normalizeApiError(err).message || 'تعذر حفظ قائمة "وصل حديثاً".');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#EAE3D8]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#241710] tracking-tight">
              إدارة قسم وصل حديثاً
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FAF5EB] text-[#A27B5C] border border-[#E8DEC0]">
              {draftEntries.length} عنصر محدد
            </span>
            {isDirty && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                تغييرات غير محفوظة
              </span>
            )}
          </div>
          <p className="text-xs text-[#8C7A6B] mt-1">
            اختر المنتجات أو رولات الأروال التي تظهر في قسم &quot;وصل حديثاً&quot; بالمتجر، وحدد ترتيب ظهورها بدقة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleResetDraft}
            disabled={isLoading || isSaving}
            className="px-3.5 py-2 rounded-xl border border-[#EAE3D8] bg-white hover:bg-[#FAF8F5] text-[#241710] text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isDirty ? 'تراجع وتحديث' : 'تحديث'}</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || !isDirty}
            className="px-4 py-2 rounded-xl bg-[#241710] hover:bg-[#3D291D] text-[#FAF5EB] text-xs font-bold flex items-center gap-2 transition-all shadow-xs disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5 text-[#EED8BE]" />
            <span>{isSaving ? 'جاري الحفظ...' : 'حفظ التغييرات'}</span>
          </button>
        </div>
      </div>

      {/* Feedback Alerts */}
      {(error || saveError) && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{saveError || error}</span>
        </div>
      )}

      {saveSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{saveSuccess}</span>
        </div>
      )}

      {/* Main Split Grid: Selected List + Catalog Picker */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Column 1: Currently Selected & Ordering */}
        <section className="xl:col-span-5 bg-white rounded-2xl border border-[#EAE3D8] shadow-xs overflow-hidden">
          <div className="px-4 py-3.5 bg-[#FAF8F5] border-b border-[#EAE3D8] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ListOrdered className="w-4 h-4 text-[#A27B5C]" />
              <h2 className="text-sm font-bold text-[#241710]">
                المنتجات المعروضة حالياً ({draftEntries.length})
              </h2>
            </div>
            {draftEntries.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setLocalDraftEntries([]);
                  setSaveSuccess(null);
                }}
                className="text-[11px] font-bold text-rose-700 hover:text-rose-900 hover:underline"
              >
                إفراغ القائمة
              </button>
            )}
          </div>

          {isLoading && draftEntries.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#8C7A6B]">
              جاري تحميل قائمة وصل حديثاً...
            </div>
          ) : draftEntries.length === 0 ? (
            <div className="p-8 text-center space-y-2.5">
              <div className="w-11 h-11 rounded-full bg-[#FAF5EB] text-[#A27B5C] flex items-center justify-center mx-auto">
                <Sparkles className="w-5 h-5" />
              </div>
              <p className="text-sm font-bold text-[#241710]">القائمة فارغة حالياً</p>
              <p className="text-xs text-[#8C7A6B] leading-relaxed max-w-xs mx-auto">
                اختر منتجات من الكتالوج المجاور لإظهارها في قسم &quot;وصل حديثاً&quot; بالواجهة الرئيسية، ثم اضغط &quot;حفظ التغييرات&quot;.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#F5EFE6]">
              {draftEntries.map((entry, idx) => {
                const key = makeEntryKey(entry.item_type, entry.item_id);
                const meta = resolveDisplayMeta(entry);
                return (
                  <li
                    key={key}
                    className="p-3.5 flex items-center gap-3 hover:bg-[#FAF8F5]/70 transition-colors"
                  >
                    {/* Order Badge */}
                    <span className="w-6 h-6 rounded-lg bg-[#241710] text-[#FAF5EB] text-[11px] font-bold font-mono flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>

                    {/* Thumbnail */}
                    <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-[#FAF8F5] border border-[#EAE3D8] shrink-0 flex items-center justify-center p-1">
                      {meta.image ? (
                        <Image
                          src={meta.image}
                          alt={meta.nameAr}
                          fill
                          className="object-contain"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <Package className="w-5 h-5 text-[#8C7A6B]" />
                      )}
                    </div>

                    {/* Details */}
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-[#241710] truncate">
                        {meta.nameAr}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            meta.isArwal
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-stone-100 text-stone-700'
                          }`}
                        >
                          {meta.isArwal ? 'أروال' : 'سجاد'}
                        </span>
                        {meta.categoryLabel && (
                          <span className="text-[10px] text-[#8C7A6B] truncate max-w-[120px]">
                            {meta.categoryLabel}
                          </span>
                        )}
                        <span className="text-[10px] font-bold text-[#241710] font-mono">
                          {meta.price.toLocaleString('ar-EG')} ج.م
                        </span>
                      </div>
                    </div>

                    {/* Reorder & Remove */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleMoveEntry(idx, -1)}
                        disabled={idx === 0}
                        className="p-1.5 rounded-lg border border-[#EAE3D8] text-[#241710] hover:bg-[#FAF5EB] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                        title="تحريك للأعلى"
                        aria-label="تحريك للأعلى"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveEntry(idx, 1)}
                        disabled={idx === draftEntries.length - 1}
                        className="p-1.5 rounded-lg border border-[#EAE3D8] text-[#241710] hover:bg-[#FAF5EB] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                        title="تحريك للأسفل"
                        aria-label="تحريك للأسفل"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveEntry(key)}
                        className="p-1.5 rounded-lg text-rose-700 hover:bg-rose-50 transition-colors"
                        title="إزالة من وصل حديثاً"
                        aria-label="إزالة من وصل حديثاً"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Column 2: Catalog Picker */}
        <section className="xl:col-span-7 bg-white rounded-2xl border border-[#EAE3D8] shadow-xs overflow-hidden">
          <div className="px-4 py-3.5 bg-[#FAF8F5] border-b border-[#EAE3D8] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#241710]">
                اختيار منتجات من الكتالوج ({filteredCatalog.length})
              </h2>
              <span className="text-[11px] text-[#8C7A6B]">
                اضغط إضافة لإدراج المنتج في الترتيب
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث بالاسم أو المعرف..."
                  className="w-full ps-9 pe-3 py-2 text-xs rounded-xl bg-white border border-[#EAE3D8] text-[#241710] placeholder-[#8C7A6B] focus:outline-none focus:border-[#241710]"
                />
                <Search className="w-4 h-4 text-[#8C7A6B] absolute start-3 top-2.5 pointer-events-none" />
              </div>

              <div className="flex items-center gap-2">
                <Filter className="w-3.5 h-3.5 text-[#A27B5C] shrink-0 hidden sm:block" />
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full sm:w-40 px-2.5 py-2 text-xs rounded-xl bg-white border border-[#EAE3D8] font-bold text-[#241710] focus:outline-none focus:border-[#241710]"
                >
                  <option value="ALL">كل التصنيفات</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name_ar || cat.name}
                    </option>
                  ))}
                </select>

                <select
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value as any)}
                  className="w-full sm:w-32 px-2.5 py-2 text-xs rounded-xl bg-white border border-[#EAE3D8] font-bold text-[#241710] focus:outline-none focus:border-[#241710]"
                >
                  <option value="ALL">كل الأنواع</option>
                  <option value="NORMAL">سجاد بالقطعة</option>
                  <option value="ARWAL">أروال بالمتر</option>
                </select>
              </div>
            </div>
          </div>

          {filteredCatalog.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#8C7A6B]">
              لا توجد منتجات مطابقة لخيارات البحث الحالية.
            </div>
          ) : (
            <div className="divide-y divide-[#F5EFE6] max-h-[540px] overflow-y-auto">
              {filteredCatalog.map((product) => {
                const entry = toEntryFromProduct(product);
                if (!entry) return null;
                const key = makeEntryKey(entry.item_type, entry.item_id);
                const selectedIndex = selectedIndexByKey.get(key);
                const isSelected = selectedIndex !== undefined;
                const cat = categories.find((c) => String(c.id) === String(product.categoryId));
                const displayPrice = product.isArawal
                  ? product.arawalUnitPricePerMeter || product.price
                  : product.price;

                return (
                  <div
                    key={key}
                    className={`p-3.5 flex items-center justify-between gap-3 transition-colors ${
                      isSelected ? 'bg-[#FAF5EB]/55' : 'hover:bg-[#FAF8F5]/70'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-11 h-11 rounded-xl overflow-hidden bg-[#FAF8F5] border border-[#EAE3D8] shrink-0 flex items-center justify-center p-1">
                        {product.images?.[0] ? (
                          <Image
                            src={product.images[0]}
                            alt={product.name_ar || product.name}
                            fill
                            className="object-contain"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <Package className="w-5 h-5 text-[#8C7A6B]" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#241710] truncate">
                          {product.name_ar || product.name}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-[#8C7A6B]">
                          {product.isArawal ? (
                            <span className="inline-flex items-center gap-1 text-amber-800 font-bold">
                              <Ruler className="w-3 h-3" />
                              أروال بالمتر
                            </span>
                          ) : (
                            <span>سجاد بالقطعة</span>
                          )}
                          {cat && <span>• {cat.name_ar || cat.name}</span>}
                          <span className="font-mono font-bold text-[#241710]">
                            • {displayPrice.toLocaleString('ar-EG')} ج.م
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isSelected ? (
                        <button
                          type="button"
                          onClick={() => handleRemoveEntry(key)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-rose-50 hover:text-rose-800 hover:border-rose-200 text-xs font-bold flex items-center gap-1.5 transition-colors"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>مضاف (#{selectedIndex + 1})</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAddEntry(product)}
                          className="px-3 py-1.5 rounded-xl bg-[#241710] hover:bg-[#3D291D] text-[#FAF5EB] text-xs font-bold flex items-center gap-1.5 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5 text-[#EED8BE]" />
                          <span>إضافة</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
