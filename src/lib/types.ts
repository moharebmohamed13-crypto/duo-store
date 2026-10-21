export type Category = 'perfumes' | 'watches' | 'wallets' | 'rings';

export interface CategoryInfo {
  id: Category;
  name: string;
  tagline: string;
  /** Suggested detail fields shown when adding a product in this category. */
  specPresets: string[];
  optionPreset: string;
}

export const CATEGORIES: CategoryInfo[] = [
  {
    id: 'perfumes',
    name: 'البرفانات',
    tagline: 'عطور مختارة بعناية لكل الأذواق',
    specPresets: ['الحجم', 'طابع الرائحة', 'مناسب لـ'],
    optionPreset: 'الحجم',
  },
  {
    id: 'watches',
    name: 'الساعات',
    tagline: 'ساعات بتصميمات هادية وأنيقة',
    specPresets: ['النوع', 'اللون', 'الخامة'],
    optionPreset: 'اللون',
  },
  {
    id: 'wallets',
    name: 'المحافظ',
    tagline: 'محافظ عملية بخامات مريحة',
    specPresets: ['الخامة', 'اللون', 'المقاس'],
    optionPreset: 'اللون',
  },
  {
    id: 'rings',
    name: 'الدبل والخواتم',
    tagline: 'دبل وخواتم لكل مناسبة',
    specPresets: ['الخامة', 'العرض'],
    optionPreset: 'المقاس',
  },
];

export const categoryName = (id: string) => CATEGORIES.find((c) => c.id === id)?.name ?? id;
export const isCategory = (id: string | undefined): id is Category => CATEGORIES.some((c) => c.id === id);

export interface Spec {
  label: string;
  value: string;
}

export interface ProductOption {
  value: string;
  price: number | null;
}

export interface Product {
  id: string;
  name: string;
  category: Category;
  badge: string | null;
  short_description: string | null;
  description: string | null;
  price: number;
  compare_at_price: number | null;
  stock: number;
  is_available: boolean;
  is_visible: boolean;
  is_featured: boolean;
  featured_rank: number;
  images: string[];
  specs: Spec[];
  option_label: string | null;
  options: ProductOption[];
  created_at: string;
  updated_at: string;
}

export interface PaymentMethod {
  id: string;
  name: string;
  enabled: boolean;
  instructions: string;
}

export interface StoreSettings {
  store_name: string;
  logo_url: string | null;
  hero_title: string | null;
  hero_subtitle: string | null;
  hero_image_url: string | null;
  category_images: Partial<Record<Category, string>>;
  whatsapp: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  instagram_url: string | null;
  facebook_url: string | null;
  tiktok_url: string | null;
  shipping_note: string | null;
  hide_out_of_stock: boolean;
  payment_methods: PaymentMethod[];
  about_text: string | null;
  shipping_text: string | null;
  returns_text: string | null;
  privacy_text: string | null;
  ring_size_guide: string | null;
}

export interface ShippingZone {
  id: number;
  name: string;
  fee: number | null;
  is_active: boolean;
  sort_order: number;
}

export type OrderStatus = 'new' | 'confirming' | 'confirmed' | 'preparing' | 'shipped' | 'delivered' | 'cancelled';

export const ORDER_STATUSES: { id: OrderStatus; label: string }[] = [
  { id: 'new', label: 'جديد' },
  { id: 'confirming', label: 'جاري التأكيد' },
  { id: 'confirmed', label: 'تم التأكيد' },
  { id: 'preparing', label: 'جاري التجهيز' },
  { id: 'shipped', label: 'تم الشحن' },
  { id: 'delivered', label: 'تم التسليم' },
  { id: 'cancelled', label: 'ملغي' },
];

export const statusLabel = (s: string) => ORDER_STATUSES.find((x) => x.id === s)?.label ?? s;

export interface OrderItem {
  id?: string;
  product_id: string | null;
  product_name: string;
  option_label: string | null;
  option_value: string | null;
  unit_price: number;
  quantity: number;
  line_total: number;
  image: string | null;
}

export interface Order {
  id: string;
  order_number: string;
  status: OrderStatus;
  customer_name: string;
  phone: string;
  zone_id: number | null;
  governorate: string;
  city: string;
  address: string;
  landmark: string | null;
  notes: string | null;
  payment_method: string;
  payment_method_label: string;
  subtotal: number;
  shipping_fee: number | null;
  total: number;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
  order_items?: OrderItem[];
}

/** What place_order() returns; kept in sessionStorage for the confirmation page. */
export interface PlacedOrder {
  order_number: string;
  created_at: string;
  customer_name: string;
  phone: string;
  governorate: string;
  city: string;
  address: string;
  payment_method: string;
  payment_instructions: string | null;
  subtotal: number;
  shipping_fee: number | null;
  total: number;
  items: OrderItem[];
}
