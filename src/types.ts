export type AppCategory =
  | 'ทั้งหมด'
  | 'งานทะเบียนและเช็คชื่อ'
  | 'จัดตารางและบริหารสอน'
  | 'กิจกรรมและเลือกตั้ง'
  | 'วัดผลและเอกสาร';

export type SubscriptionPlanId = 'teacher' | 'school' | 'multi_year';

export interface SubscriptionPlan {
  id: SubscriptionPlanId;
  name: string;
  shortDesc: string;
  durationMonths: number;
  billingLabel: string;
  priceMultiplier: number;
  deliverables: string[];
}

export interface WebAppProduct {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  category: Exclude<AppCategory, 'ทั้งหมด'>;
  techStack: string;
  baseAnnualPrice: number;
  imageUrl?: string;
  customPreviewType?: 'docucert';
  badgeText?: string;
  description: string;
  highlights: string[];
  specs: {
    label: string;
    value: string;
  }[];
  demoMetrics: {
    title: string;
    primaryStat: string;
    secondaryStat: string;
    rows: { label: string; value: string; status: string }[];
  };
}

export interface CartItem {
  product: WebAppProduct;
  plan: SubscriptionPlan;
  quantity: number;
  purchaseType: 'new' | 'renewal';
  targetLicenseKey?: string;
  currentExpiresAt?: string;
}

export type PaymentChannelId =
  | 'promptpay'
  | 'card'
  | 'mobile_banking'
  | 'ewallet'
  | 'bank_transfer';

export interface TaxInvoiceInfo {
  enabled: boolean;
  companyName: string;
  taxId: string;
  branch: string;
  address: string;
}

export interface PurchasedSubscription {
  productId: string;
  productName: string;
  planId: SubscriptionPlanId;
  planName: string;
  purchaseType: 'new' | 'renewal';
  durationMonths: number;
  quantity: number;
  unitPrice: number;
  licenseKeys: string[];
  expiresAt: string;
}

export interface ActiveLicense {
  licenseKey: string;
  ownerUid?: string;
  productId: string;
  productName: string;
  planId: SubscriptionPlanId;
  planName: string;
  ownerEmail: string;
  activatedAt: string;
  expiresAt: string;
  lastOrderNumber: string;
}

export interface OrderRecord {
  orderNumber: string;
  ownerUid?: string;
  createdAt: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  paymentChannel: PaymentChannelId;
  paymentChannelLabel: string;
  paymentDetail: string;
  subtotal: number;
  discount: number;
  vatAmount: number;
  totalAmount: number;
  taxInvoice?: TaxInvoiceInfo;
  items: PurchasedSubscription[];
  status: 'ชำระเงินสำเร็จ' | 'รอตรวจสอบสลิป' | 'ยกเลิก';
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  createdAt: string;
  updatedAt: string;
}
