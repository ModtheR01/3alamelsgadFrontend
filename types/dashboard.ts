export interface InstaPayWallet {
  address?: string;
  number?: string;
}

export type PaymentWalletValue = string | InstaPayWallet;

export interface PaymentWallets {
  mobile_wallet?: string;
  vodafone_cash?: string;
  instapay?: InstaPayWallet | string;
  [key: string]: PaymentWalletValue | undefined;
}

export interface DashboardSettings {
  id?: number;
  deposit_percentage?: string | number;
  payment_wallets?: PaymentWallets | Record<string, any> | null;
  phone?: string;
  whatsapp?: string;
  address?: string;
  updated_at?: string;
}

export interface DashboardSettingsPatch {
  deposit_percentage?: string | number;
  // A key or nested sub_key set to `null` deletes that wallet server-side; omitted keys are left untouched.
  payment_wallets?: Record<string, any>;
  phone?: string;
  whatsapp?: string;
  address?: string;
}

export type NewArrivalItemType = 'product' | 'arwal';

export interface BackendNewArrivalItem {
  id: number;
  item_type: NewArrivalItemType;
  item_id: number;
  display_order: number;
  product: any | null;
  arwal: any | null;
}

export interface NewArrivalsResponse {
  count: number;
  items: BackendNewArrivalItem[];
}

export interface NewArrivalUpdateEntry {
  item_type: NewArrivalItemType;
  item_id: number;
}

export interface NewArrivalToggleRequest {
  item_type: NewArrivalItemType;
  item_id: number;
  is_new_arrival?: boolean;
}

export interface NewArrivalToggleResponse extends NewArrivalsResponse {
  item_type: NewArrivalItemType;
  item_id: number;
  is_new_arrival: boolean;
}
