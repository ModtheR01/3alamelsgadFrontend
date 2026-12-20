export type OfferType = 'PERCENTAGE' | 'BUNDLE' | 'FREE_SHIPPING';
export type OfferTargetType = 'PRODUCTS' | 'CATEGORIES' | 'SUBCATEGORIES';

export interface OfferProduct {
  id?: number;
  product_id: number;
  size_id?: number | null;
  size_name?: string;
  product_name?: string;
  product_price?: string | number;
  quantity?: number;
  discount_percentage?: number | string | null;
}

export interface BackendOfferProductTarget {
  product_id: number;
  size_id?: number | null;
  size_name?: string;
  quantity?: number;
  discount_percentage?: number | string | null;
  size?: { id: number; width: string; length: string };
}

export interface BackendOfferArwalTarget {
  arwal_id: number;
  quantity?: number;
  discount_percentage?: number | string | null;
}

export interface BackendOfferCategoryTarget {
  category_id: number;
  name_ar?: string;
  name_en?: string;
  category_name_ar?: string;
  category_name_en?: string;
  discount_percentage?: number | string | null;
}

export interface BackendOfferSubcategoryTarget {
  subcategory_id: number;
  category_id?: number;
  name_ar?: string;
  name_en?: string;
  subcategory_name_ar?: string;
  subcategory_name_en?: string;
  discount_percentage?: number | string | null;
}

export interface BackendOffer {
  id: number;
  name: string;
  name_ar?: string;
  name_en?: string;
  offer_type: OfferType;
  target_type?: OfferTargetType;
  percentage: string | number | null;
  bundle_price: string | number | null;
  products: OfferProduct[];
  offer_products?: BackendOfferProductTarget[];
  offer_arwals?: BackendOfferArwalTarget[];
  offer_categories?: BackendOfferCategoryTarget[];
  categories?: BackendOfferCategoryTarget[];
  offer_subcategories?: BackendOfferSubcategoryTarget[];
  subcategories?: BackendOfferSubcategoryTarget[];
  original_price?: string | number;
  discount_amount?: string | number;
  offer_price?: string | number;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  status?: 'ACTIVE' | 'SCHEDULED' | 'EXPIRED' | 'DISABLED';
  is_currently_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface OfferProductRequest {
  product_id: number;
  size_id?: number | null;
  quantity?: number;
  discount_percentage?: number | string | null;
}

export interface OfferCategoryRequest {
  category_id: number;
  discount_percentage?: number | string | null;
}

export interface OfferSubcategoryRequest {
  subcategory_id: number;
  discount_percentage?: number | string | null;
}

export interface OfferCreateRequest {
  name?: string;
  name_ar?: string;
  name_en?: string;
  offer_type: OfferType;
  target_type?: OfferTargetType;
  percentage?: number | string | null;
  bundle_price?: number | string | null;
  products?: OfferProductRequest[];
  offer_products?: OfferProductRequest[];
  offer_categories?: OfferCategoryRequest[];
  categories?: OfferCategoryRequest[];
  offer_subcategories?: OfferSubcategoryRequest[];
  subcategories?: OfferSubcategoryRequest[];
  starts_at?: string | null;
  ends_at?: string | null;
  is_active: boolean;
}

export type OfferUpdateRequest = Partial<OfferCreateRequest>;
