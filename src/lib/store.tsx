import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { fetchSettings, fetchZones } from './api';
import { isConfigured } from './supabase';
import type { ShippingZone, StoreSettings } from './types';

export const DEFAULT_SETTINGS: StoreSettings = {
  store_name: 'DUO STORE',
  logo_url: null,
  hero_title: 'اختار اللي يناسب ذوقك',
  hero_subtitle: null,
  hero_image_url: null,
  category_images: {},
  whatsapp: null,
  phone: null,
  email: null,
  address: null,
  instagram_url: null,
  facebook_url: null,
  tiktok_url: null,
  shipping_note: null,
  hide_out_of_stock: false,
  payment_methods: [{ id: 'cod', name: 'الدفع عند الاستلام', enabled: true, instructions: '' }],
  about_text: null,
  shipping_text: null,
  returns_text: null,
  privacy_text: null,
  ring_size_guide: null,
};

interface StoreState {
  settings: StoreSettings;
  zones: ShippingZone[];
  loaded: boolean;
  error: boolean;
  reload: () => void;
}

const StoreContext = createContext<StoreState>({
  settings: DEFAULT_SETTINGS,
  zones: [],
  loaded: false,
  error: false,
  reload: () => {},
});

export function StoreProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [zones, setZones] = useState<ShippingZone[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  const load = useCallback(() => {
    if (!isConfigured) {
      setLoaded(true);
      setError(true);
      return;
    }
    Promise.all([fetchSettings(), fetchZones()])
      .then(([s, z]) => {
        setSettings({ ...DEFAULT_SETTINGS, ...s, category_images: s.category_images ?? {} });
        setZones(z);
        setError(false);
      })
      .catch(() => setError(true))
      .finally(() => setLoaded(true));
  }, []);

  useEffect(load, [load]);

  return (
    <StoreContext.Provider value={{ settings, zones, loaded, error, reload: load }}>{children}</StoreContext.Provider>
  );
}

export const useStore = () => useContext(StoreContext);

/** Lowest known shipping fee, for "الشحن يبدأ من …" hints. */
export function minShippingFee(zones: ShippingZone[]) {
  const fees = zones.map((z) => z.fee).filter((f): f is number => f != null);
  return fees.length ? Math.min(...fees) : null;
}
