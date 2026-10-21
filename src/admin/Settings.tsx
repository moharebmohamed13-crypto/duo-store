import { useEffect, useState, type ReactNode } from 'react';
import { CategoryArt } from '../components/CategoryArt';
import { Icon } from '../components/Icon';
import { ErrorState, Spinner } from '../components/ui';
import { fetchSettings, fetchZones } from '../lib/api';
import { setTitle, toLatinDigits } from '../lib/format';
import { useStore } from '../lib/store';
import { supabase } from '../lib/supabase';
import { CATEGORIES, statusLabel, type Category, type PaymentMethod, type ShippingZone, type StoreSettings } from '../lib/types';
import { removeImages, uploadImage } from './media';
import { AdminPageHead, errorText, Switch, useToast } from './ui';

type Tab = 'store' | 'shipping' | 'payment' | 'pages' | 'display' | 'account';
const TABS: { id: Tab; label: string }[] = [
  { id: 'store', label: 'بيانات المتجر' },
  { id: 'shipping', label: 'الشحن' },
  { id: 'payment', label: 'الدفع' },
  { id: 'pages', label: 'الصفحات' },
  { id: 'display', label: 'العرض والنسخ الاحتياطي' },
  { id: 'account', label: 'الحساب' },
];

function SaveBar({ busy, onSave, label = 'حفظ التغييرات' }: { busy: boolean; onSave: () => void; label?: string }) {
  return (
    <div className="save-bar">
      <button type="button" className="btn btn-dark" onClick={onSave} disabled={busy}>
        {busy && <span className="spinner sm" aria-hidden="true" />}
        {label}
      </button>
    </div>
  );
}

function ImageSetting({
  label,
  hint,
  url,
  onChange,
  folder,
  round,
  fallback,
  keepAlpha,
}: {
  label: string;
  hint?: string;
  url: string | null | undefined;
  onChange: (url: string | null) => void;
  folder: string;
  round?: boolean;
  fallback?: ReactNode;
  keepAlpha?: boolean;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await uploadImage(file, folder, { maxSize: 1800, keepAlpha }));
    } catch (e) {
      toast(errorText(e), 'error');
    }
    setBusy(false);
  };
  return (
    <div className="image-setting">
      <span className={round ? 'image-setting-preview round' : 'image-setting-preview'}>
        {url ? <img src={url} alt="" /> : fallback ?? <Icon name="image" size={28} />}
      </span>
      <span className="image-setting-body">
        <strong>{label}</strong>
        {hint && <small>{hint}</small>}
        <span className="image-setting-actions">
          <label className="btn btn-outline btn-sm">
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} disabled={busy} />
            {busy ? <span className="spinner sm dark" aria-hidden="true" /> : <Icon name="upload" size={16} />}
            {url ? 'غيّر الصورة' : 'ارفع صورة'}
          </label>
          {url && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(null)}>
              شيل الصورة
            </button>
          )}
        </span>
      </span>
    </div>
  );
}

function download(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function fetchAll<T>(table: string, select = '*'): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select(select).range(from, from + 999);
    if (error) throw error;
    out.push(...(data as T[]));
    if (!data || data.length < 1000) return out;
  }
}

export default function Settings() {
  const toast = useToast();
  const store = useStore();
  const [tab, setTab] = useState<Tab>('store');
  const [s, setS] = useState<StoreSettings | null>(null);
  const [zones, setZones] = useState<(ShippingZone & { _new?: boolean })[]>([]);
  const [deletedZones, setDeletedZones] = useState<number[]>([]);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState({ next: '', confirm: '' });
  const [replaced, setReplaced] = useState<string[]>([]);

  const load = () => {
    setError(false);
    Promise.all([fetchSettings(), fetchZones(true)])
      .then(([settings, z]) => {
        setS({ ...settings, category_images: settings.category_images ?? {} });
        setZones(z);
        setDeletedZones([]);
      })
      .catch(() => setError(true));
  };

  useEffect(() => {
    setTitle('الإعدادات');
    load();
  }, []);

  if (error) return <ErrorState onRetry={load} />;
  if (!s) return <Spinner />;

  const set = <K extends keyof StoreSettings>(key: K, value: StoreSettings[K]) => setS((x) => (x ? { ...x, [key]: value } : x));
  const setImage = (key: 'logo_url' | 'hero_image_url', url: string | null) => {
    if (s[key]) setReplaced((r) => [...r, s[key]!]);
    set(key, url);
  };
  const setCategoryImage = (c: Category, url: string | null) => {
    const prev = s.category_images[c];
    if (prev) setReplaced((r) => [...r, prev]);
    const next = { ...s.category_images };
    if (url) next[c] = url;
    else delete next[c];
    set('category_images', next);
  };

  const saveSettings = async (fields: (keyof StoreSettings)[]) => {
    setBusy(true);
    const changes = Object.fromEntries(fields.map((f) => [f, typeof s[f] === 'string' ? (s[f] as string).trim() || null : s[f]]));
    if (fields.includes('store_name') && !changes.store_name) changes.store_name = 'DUO STORE';
    const { error } = await supabase.from('store_settings').update(changes).eq('id', 1);
    setBusy(false);
    if (error) return toast(errorText(error), 'error');
    const stillUsed = new Set([s.logo_url, s.hero_image_url, ...Object.values(s.category_images)]);
    removeImages(replaced.filter((u) => !stillUsed.has(u)));
    setReplaced([]);
    store.reload();
    toast('اتحفظت الإعدادات');
  };

  const saveZones = async () => {
    for (const z of zones) {
      if (!z.name.trim()) return toast('في محافظة من غير اسم.', 'error');
      if (z.fee != null && (Number.isNaN(z.fee) || z.fee < 0)) return toast(`مصاريف الشحن لـ «${z.name}» مش صحيحة.`, 'error');
    }
    setBusy(true);
    try {
      if (deletedZones.length) {
        const { error } = await supabase.from('shipping_zones').delete().in('id', deletedZones);
        if (error) throw error;
      }
      const existing = zones.filter((z) => !z._new).map(({ _new, ...z }) => ({ ...z, name: z.name.trim() }));
      if (existing.length) {
        const { error } = await supabase.from('shipping_zones').upsert(existing);
        if (error) throw error;
      }
      const added = zones.filter((z) => z._new).map((z) => ({ name: z.name.trim(), fee: z.fee, is_active: z.is_active, sort_order: z.sort_order }));
      if (added.length) {
        const { error } = await supabase.from('shipping_zones').insert(added);
        if (error) throw error;
      }
      const { error } = await supabase.from('store_settings').update({ shipping_note: s.shipping_note?.trim() || null }).eq('id', 1);
      if (error) throw error;
      setZones(await fetchZones(true));
      setDeletedZones([]);
      store.reload();
      toast('اتحفظت إعدادات الشحن');
    } catch (e) {
      toast(errorText(e), 'error');
    }
    setBusy(false);
  };

  const setMethod = (i: number, changes: Partial<PaymentMethod>) =>
    set('payment_methods', s.payment_methods.map((m, j) => (j === i ? { ...m, ...changes } : m)));

  const savePayments = () => {
    if (s.payment_methods.some((m) => !m.name.trim())) return toast('في طريقة دفع من غير اسم.', 'error');
    if (!s.payment_methods.some((m) => m.enabled)) return toast('لازم تفعّل طريقة دفع واحدة على الأقل.', 'error');
    saveSettings(['payment_methods']);
  };

  const backup = async () => {
    setBusy(true);
    try {
      const [products, orders, items, zonesAll, settings] = await Promise.all([
        fetchAll('products'),
        fetchAll('orders'),
        fetchAll('order_items'),
        fetchAll('shipping_zones'),
        fetchAll('store_settings'),
      ]);
      const stamp = new Date().toISOString().slice(0, 10);
      download(
        `duo-store-backup-${stamp}.json`,
        JSON.stringify({ exported_at: new Date().toISOString(), products, orders, order_items: items, shipping_zones: zonesAll, store_settings: settings }, null, 2),
        'application/json',
      );
      toast('اتنزلت النسخة الاحتياطية');
    } catch (e) {
      toast(errorText(e), 'error');
    }
    setBusy(false);
  };

  const exportOrders = async () => {
    setBusy(true);
    try {
      type Row = Record<string, unknown> & { order_items?: { product_name: string; option_value: string | null; quantity: number }[] };
      const orders = await fetchAll<Row>('orders', '*, order_items(product_name, option_value, quantity)');
      const cols: [string, (o: Row) => unknown][] = [
        ['رقم الطلب', (o) => o.order_number],
        ['التاريخ', (o) => new Date(o.created_at as string).toLocaleString('en-GB', { timeZone: 'Africa/Cairo' })],
        ['الحالة', (o) => statusLabel(o.status as string)],
        ['العميل', (o) => o.customer_name],
        ['الموبايل', (o) => o.phone],
        ['المحافظة', (o) => o.governorate],
        ['المدينة', (o) => o.city],
        ['العنوان', (o) => o.address],
        ['المنتجات', (o) => (o.order_items ?? []).map((i) => `${i.product_name}${i.option_value ? ` (${i.option_value})` : ''} × ${i.quantity}`).join(' | ')],
        ['إجمالي المنتجات', (o) => o.subtotal],
        ['الشحن', (o) => o.shipping_fee ?? ''],
        ['الإجمالي', (o) => o.total],
        ['الدفع', (o) => o.payment_method_label],
        ['ملاحظات العميل', (o) => o.notes ?? ''],
      ];
      const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const csv = [cols.map((c) => esc(c[0])).join(','), ...orders.map((o) => cols.map((c) => esc(c[1](o))).join(','))].join('\r\n');
      download(`duo-store-orders-${new Date().toISOString().slice(0, 10)}.csv`, '﻿' + csv, 'text/csv;charset=utf-8');
      toast(`اتنزل ملف فيه ${orders.length} طلب`);
    } catch (e) {
      toast(errorText(e), 'error');
    }
    setBusy(false);
  };

  const changePassword = async () => {
    if (pw.next.length < 8) return toast('كلمة السر لازم تكون 8 حروف أو أرقام على الأقل.', 'error');
    if (pw.next !== pw.confirm) return toast('كلمتين السر مش زي بعض.', 'error');
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw.next });
    setBusy(false);
    if (error) return toast(/same/i.test(error.message) ? 'اختار كلمة سر مختلفة عن القديمة.' : 'معرفناش نغيّر كلمة السر.', 'error');
    setPw({ next: '', confirm: '' });
    toast('اتغيّرت كلمة السر');
  };

  const text = (key: keyof StoreSettings, label: string, opts: { ltr?: boolean; placeholder?: string; type?: string; hint?: string } = {}) => (
    <div className="field">
      <label htmlFor={`s-${key}`}>{label}</label>
      <input
        id={`s-${key}`}
        type={opts.type ?? 'text'}
        dir={opts.ltr ? 'ltr' : undefined}
        placeholder={opts.placeholder}
        value={(s[key] as string | null) ?? ''}
        onChange={(e) => set(key, e.target.value as never)}
      />
      {opts.hint && <p className="help">{opts.hint}</p>}
    </div>
  );

  const area = (key: keyof StoreSettings, label: string, rows = 8) => (
    <div className="field">
      <label htmlFor={`s-${key}`}>{label}</label>
      <textarea id={`s-${key}`} rows={rows} value={(s[key] as string | null) ?? ''} onChange={(e) => set(key, e.target.value as never)} />
    </div>
  );

  return (
    <>
      <AdminPageHead title="الإعدادات" />
      <div className="tabs" role="tablist" aria-label="أقسام الإعدادات">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'tab active' : 'tab'} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'store' && (
        <div className="settings-stack">
          <section className="card form-card">
            <h2 className="card-title">الهوية</h2>
            {text('store_name', 'اسم المتجر')}
            <ImageSetting
              label="اللوجو"
              hint="ارفع ملف اللوجو الأصلي (PNG بخلفية شفافة أو مربع). لو مفيش، بيظهر شكل مطابق للوجو."
              url={s.logo_url}
              onChange={(u) => setImage('logo_url', u)}
              folder="branding"
              round
              keepAlpha
            />
            {text('hero_title', 'الجملة الترحيبية', { placeholder: 'اختار اللي يناسب ذوقك' })}
            {text('hero_subtitle', 'وصف قصير للمتجر', { hint: 'بيظهر في أسفل الصفحة.' })}
            <ImageSetting
              label="صورة الواجهة (اختياري)"
              hint="بتظهر ورا الجملة الترحيبية. لو مفيش، الواجهة بتبقى بلون المتجر الغامق."
              url={s.hero_image_url}
              onChange={(u) => setImage('hero_image_url', u)}
              folder="branding"
            />
          </section>
          <section className="card form-card">
            <h2 className="card-title">صور الأقسام</h2>
            <div className="category-settings">
              {CATEGORIES.map((c) => (
                <ImageSetting
                  key={c.id}
                  label={c.name}
                  url={s.category_images[c.id]}
                  onChange={(u) => setCategoryImage(c.id, u)}
                  folder="categories"
                  fallback={<CategoryArt category={c.id} />}
                />
              ))}
            </div>
          </section>
          <section className="card form-card">
            <h2 className="card-title">بيانات التواصل</h2>
            <div className="field-row">
              {text('whatsapp', 'رقم الواتساب', { ltr: true, placeholder: '01xxxxxxxxx', type: 'tel' })}
              {text('phone', 'رقم خدمة العملاء', { ltr: true, placeholder: '01xxxxxxxxx', type: 'tel' })}
            </div>
            <div className="field-row">
              {text('email', 'الإيميل', { ltr: true, type: 'email' })}
              {text('address', 'العنوان (اختياري)')}
            </div>
            {text('instagram_url', 'لينك إنستجرام', { ltr: true, placeholder: 'https://instagram.com/...' })}
            {text('facebook_url', 'لينك فيسبوك', { ltr: true, placeholder: 'https://facebook.com/...' })}
            {text('tiktok_url', 'لينك تيك توك', { ltr: true, placeholder: 'https://tiktok.com/@...' })}
          </section>
          <SaveBar
            busy={busy}
            onSave={() =>
              saveSettings([
                'store_name',
                'logo_url',
                'hero_title',
                'hero_subtitle',
                'hero_image_url',
                'category_images',
                'whatsapp',
                'phone',
                'email',
                'address',
                'instagram_url',
                'facebook_url',
                'tiktok_url',
              ])
            }
          />
        </div>
      )}

      {tab === 'shipping' && (
        <div className="settings-stack">
          <section className="card form-card">
            <h2 className="card-title">ملاحظة الشحن</h2>
            <textarea rows={2} value={s.shipping_note ?? ''} onChange={(e) => set('shipping_note', e.target.value)} aria-label="ملاحظة الشحن" />
            <p className="help">بتظهر في الصفحة الرئيسية تحت «الشحن والتوصيل».</p>
          </section>
          <section className="card form-card">
            <div className="card-head-row">
              <h2 className="card-title">المحافظات ومصاريف الشحن</h2>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() =>
                  setZones([...zones, { id: -Date.now(), name: '', fee: null, is_active: true, sort_order: zones.length + 1, _new: true }])
                }
              >
                <Icon name="plus" size={16} /> منطقة جديدة
              </button>
            </div>
            <p className="help">سيب المبلغ فاضي لو هتحدده مع العميل وقت التأكيد. المحافظة المقفولة مش بتظهر للعميل.</p>
            <div className="zone-list">
              {zones.map((z, i) => (
                <div key={z.id} className="zone-row">
                  <input
                    aria-label="اسم المحافظة"
                    value={z.name}
                    onChange={(e) => setZones(zones.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                  />
                  <input
                    aria-label={`مصاريف الشحن لـ ${z.name}`}
                    inputMode="decimal"
                    dir="ltr"
                    placeholder="—"
                    value={z.fee ?? ''}
                    onChange={(e) => {
                      const t = toLatinDigits(e.target.value).trim();
                      setZones(zones.map((x, j) => (j === i ? { ...x, fee: t === '' ? null : Number(t) } : x)));
                    }}
                  />
                  <Switch
                    checked={z.is_active}
                    onChange={(v) => setZones(zones.map((x, j) => (j === i ? { ...x, is_active: v } : x)))}
                    label="متاحة"
                  />
                  <button
                    type="button"
                    className="icon-btn danger"
                    aria-label={`احذف ${z.name}`}
                    onClick={() => {
                      if (!z._new) setDeletedZones([...deletedZones, z.id]);
                      setZones(zones.filter((_, j) => j !== i));
                    }}
                  >
                    <Icon name="trash" size={18} />
                  </button>
                </div>
              ))}
            </div>
          </section>
          <SaveBar busy={busy} onSave={saveZones} />
        </div>
      )}

      {tab === 'payment' && (
        <div className="settings-stack">
          <section className="card form-card">
            <h2 className="card-title">طرق الدفع</h2>
            <p className="help">فعّل الطرق المتاحة فعلًا بس. التعليمات بتظهر للعميل لما يختار الطريقة، وفي صفحة تأكيد الطلب.</p>
            {s.payment_methods.map((m, i) => (
              <div key={m.id} className="pay-setting">
                <div className="pay-setting-head">
                  <Switch checked={m.enabled} onChange={(v) => setMethod(i, { enabled: v })} label={m.enabled ? 'مفعّلة' : 'مقفولة'} />
                  {!['cod', 'instapay', 'vodafone_cash'].includes(m.id) && (
                    <button
                      type="button"
                      className="icon-btn danger"
                      aria-label={`احذف ${m.name}`}
                      onClick={() => set('payment_methods', s.payment_methods.filter((_, j) => j !== i))}
                    >
                      <Icon name="trash" size={18} />
                    </button>
                  )}
                </div>
                <div className="field">
                  <label htmlFor={`pm-n-${i}`}>الاسم</label>
                  <input id={`pm-n-${i}`} value={m.name} onChange={(e) => setMethod(i, { name: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor={`pm-i-${i}`}>التعليمات للعميل</label>
                  <textarea id={`pm-i-${i}`} rows={2} value={m.instructions} onChange={(e) => setMethod(i, { instructions: e.target.value })} />
                </div>
              </div>
            ))}
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => set('payment_methods', [...s.payment_methods, { id: `custom_${Date.now()}`, name: '', enabled: false, instructions: '' }])}
            >
              <Icon name="plus" size={16} /> طريقة دفع جديدة
            </button>
            <p className="help">الدفع بالبطاقة أونلاين محتاج حساب عند شركة دفع (زي Paymob أو Fawry) — ممكن يتضاف بعدين.</p>
          </section>
          <SaveBar busy={busy} onSave={savePayments} />
        </div>
      )}

      {tab === 'pages' && (
        <div className="settings-stack">
          <section className="card form-card">
            <p className="help">
              سطر فاضي = فقرة جديدة. السطر اللي بيبدأ بـ «-» بيظهر كنقطة في قائمة. امسح أي نص بين [ ] واكتب المعلومة الصح.
            </p>
            {area('about_text', 'من نحن')}
            {area('shipping_text', 'الشحن والتوصيل')}
            {area('returns_text', 'الاستبدال والاسترجاع')}
            {area('privacy_text', 'سياسة الخصوصية')}
            {area('ring_size_guide', 'طريقة اختيار مقاس الدبل والخواتم', 5)}
          </section>
          <SaveBar busy={busy} onSave={() => saveSettings(['about_text', 'shipping_text', 'returns_text', 'privacy_text', 'ring_size_guide'])} />
        </div>
      )}

      {tab === 'display' && (
        <div className="settings-stack">
          <section className="card form-card">
            <h2 className="card-title">عرض المنتجات</h2>
            <Switch
              checked={s.hide_out_of_stock}
              onChange={(v) => set('hide_out_of_stock', v)}
              label="اخفي المنتجات غير المتاحة"
              hint="لو مقفولة، المنتج اللي خلص بيفضل ظاهر وعليه «غير متاح»."
            />
            <div className="field">
              <span className="label">العملة</span>
              <p className="readonly">الجنيه المصري (EGP)</p>
            </div>
            <SaveBar busy={busy} onSave={() => saveSettings(['hide_out_of_stock'])} />
          </section>
          <section className="card form-card">
            <h2 className="card-title">النسخ الاحتياطي</h2>
            <p className="help">نزّل نسخة من كل البيانات واحفظها في مكان آمن (مثلًا Google Drive). يُفضّل مرة كل أسبوع.</p>
            <div className="button-row">
              <button type="button" className="btn btn-outline" onClick={backup} disabled={busy}>
                <Icon name="download" size={18} /> نسخة احتياطية كاملة (JSON)
              </button>
              <button type="button" className="btn btn-outline" onClick={exportOrders} disabled={busy}>
                <Icon name="download" size={18} /> الطلبات كملف Excel (CSV)
              </button>
            </div>
          </section>
        </div>
      )}

      {tab === 'account' && (
        <div className="settings-stack">
          <section className="card form-card narrow-card">
            <h2 className="card-title">تغيير كلمة السر</h2>
            <div className="field">
              <label htmlFor="pw1">كلمة السر الجديدة</label>
              <input id="pw1" type="password" dir="ltr" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="pw2">اكتبها تاني</label>
              <input id="pw2" type="password" dir="ltr" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
            </div>
            <SaveBar busy={busy} onSave={changePassword} label="غيّر كلمة السر" />
          </section>
        </div>
      )}
    </>
  );
}
