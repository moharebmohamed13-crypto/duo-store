import { supabase } from './supabase';
import type { Category, Product, ShippingZone, StoreSettings } from './types';

function normalizeProduct(p: Product): Product {
  return {
    ...p,
    price: Number(p.price),
    compare_at_price: p.compare_at_price == null ? null : Number(p.compare_at_price),
    images: p.images ?? [],
    specs: Array.isArray(p.specs) ? p.specs : [],
    options: Array.isArray(p.options)
      ? p.options.map((o) => ({ value: o.value, price: o.price == null ? null : Number(o.price) }))
      : [],
  };
}

export async function fetchSettings(): Promise<StoreSettings> {
  const { data, error } = await supabase.from('store_settings').select('*').eq('id', 1).single();
  if (error) throw error;
  return data as StoreSettings;
}

export async function fetchZones(includeInactive = false): Promise<ShippingZone[]> {
  let q = supabase.from('shipping_zones').select('*').order('sort_order').order('name');
  if (!includeInactive) q = q.eq('is_active', true);
  const { data, error } = await q;
  if (error) throw error;
  return (data as ShippingZone[]).map((z) => ({ ...z, fee: z.fee == null ? null : Number(z.fee) }));
}

export async function fetchCategoryProducts(category: Category): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('category', category)
    .eq('is_visible', true)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as Product[]).map(normalizeProduct);
}

export async function fetchFeatured(limit = 8): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('is_visible', true)
    .eq('is_featured', true)
    .eq('is_available', true)
    .gt('stock', 0)
    .order('featured_rank')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data as Product[]).map(normalizeProduct);
}

export async function fetchVisibleProducts(): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('is_visible', true)
    .order('created_at', { ascending: false })
    .limit(1000);
  if (error) throw error;
  return (data as Product[]).map(normalizeProduct);
}

export async function fetchProduct(id: string): Promise<Product | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await supabase.from('products').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data ? normalizeProduct(data as Product) : null;
}

export async function fetchProductsByIds(ids: string[]): Promise<Product[]> {
  if (!ids.length) return [];
  const { data, error } = await supabase.from('products').select('*').in('id', ids);
  if (error) throw error;
  return (data as Product[]).map(normalizeProduct);
}

export { normalizeProduct };
