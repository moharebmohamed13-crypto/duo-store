import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import { ProductCard } from '../components/ProductCard';
import { Breadcrumbs, EmptyState, ErrorState, Spinner } from '../components/ui';
import { fetchVisibleProducts } from '../lib/api';
import { inStock, money, normalizeArabic, setTitle, textBlocks, whatsappLink } from '../lib/format';
import { useStore } from '../lib/store';
import type { Product, StoreSettings } from '../lib/types';

function Prose({ text }: { text: string | null }) {
  const blocks = textBlocks(text);
  if (!blocks.length) return <p className="note">المحتوى ده هيتضاف قريب.</p>;
  return (
    <div className="prose">
      {blocks.map((b, i) =>
        b.type === 'p' ? (
          <p key={i}>{b.text}</p>
        ) : (
          <ul key={i}>
            {b.items.map((it, j) => (
              <li key={j}>{it}</li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}

const PAGES: Record<string, { title: string; field: keyof StoreSettings }> = {
  about: { title: 'من نحن', field: 'about_text' },
  shipping: { title: 'الشحن والتوصيل', field: 'shipping_text' },
  returns: { title: 'الاستبدال والاسترجاع', field: 'returns_text' },
  privacy: { title: 'سياسة الخصوصية', field: 'privacy_text' },
};

export function InfoPage({ page }: { page: keyof typeof PAGES }) {
  const { settings, zones, loaded } = useStore();
  const { title, field } = PAGES[page];
  useEffect(() => setTitle(title), [title]);

  return (
    <div className="container page narrow">
      <Breadcrumbs items={[{ to: '/', label: 'الرئيسية' }, { label: title }]} />
      <h1 className="page-title">{title}</h1>
      {!loaded ? <Spinner /> : <Prose text={settings[field] as string | null} />}
      {page === 'shipping' && zones.length > 0 && (
        <section className="card zone-card">
          <h2 className="card-title">مصاريف الشحن حسب المحافظة</h2>
          <table className="zone-table">
            <thead>
              <tr>
                <th scope="col">المحافظة</th>
                <th scope="col">مصاريف الشحن</th>
              </tr>
            </thead>
            <tbody>
              {zones.map((z) => (
                <tr key={z.id}>
                  <td>{z.name}</td>
                  <td>{z.fee != null ? money(z.fee) : 'تتحدد عند التأكيد'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}

export function ContactPage() {
  const { settings } = useStore();
  useEffect(() => setTitle('تواصل معنا'), []);

  const items: { icon: IconName; label: string; value: string; href: string; ltr?: boolean }[] = [];
  if (settings.whatsapp)
    items.push({ icon: 'whatsapp', label: 'واتساب', value: settings.whatsapp, href: whatsappLink(settings.whatsapp), ltr: true });
  if (settings.phone) items.push({ icon: 'phone', label: 'اتصل بينا', value: settings.phone, href: `tel:${settings.phone}`, ltr: true });
  if (settings.email) items.push({ icon: 'mail', label: 'الإيميل', value: settings.email, href: `mailto:${settings.email}`, ltr: true });
  if (settings.instagram_url) items.push({ icon: 'instagram', label: 'إنستجرام', value: 'تابعنا', href: settings.instagram_url });
  if (settings.facebook_url) items.push({ icon: 'facebook', label: 'فيسبوك', value: 'تابعنا', href: settings.facebook_url });
  if (settings.tiktok_url) items.push({ icon: 'tiktok', label: 'تيك توك', value: 'تابعنا', href: settings.tiktok_url });

  return (
    <div className="container page narrow">
      <Breadcrumbs items={[{ to: '/', label: 'الرئيسية' }, { label: 'تواصل معنا' }]} />
      <h1 className="page-title">تواصل معنا</h1>
      <p className="page-sub">عندك سؤال عن منتج أو طلب؟ كلّمنا على أي وسيلة من دول.</p>
      {items.length === 0 && !settings.address ? (
        <p className="note">بيانات التواصل هتتضاف قريب.</p>
      ) : (
        <div className="contact-grid">
          {items.map((it) => (
            <a
              key={it.label}
              className="card contact-item"
              href={it.href}
              target={it.href.startsWith('http') ? '_blank' : undefined}
              rel="noopener noreferrer"
            >
              <Icon name={it.icon} size={26} />
              <span>
                <strong>{it.label}</strong>
                <small dir={it.ltr ? 'ltr' : undefined}>{it.value}</small>
              </span>
            </a>
          ))}
          {settings.address && (
            <div className="card contact-item">
              <Icon name="pin" size={26} />
              <span>
                <strong>العنوان</strong>
                <small>{settings.address}</small>
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function SearchPage() {
  const [params] = useSearchParams();
  const q = params.get('q') ?? '';
  const { settings } = useStore();
  const [all, setAll] = useState<Product[] | null>(null);
  const [error, setError] = useState(false);

  const load = () => {
    setError(false);
    fetchVisibleProducts()
      .then(setAll)
      .catch(() => setError(true));
  };
  useEffect(load, []);
  useEffect(() => setTitle(q ? `بحث: ${q}` : 'بحث'), [q]);

  const results = useMemo(() => {
    if (!all) return null;
    const terms = normalizeArabic(q).split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    return all
      .filter((p) => !settings.hide_out_of_stock || inStock(p))
      .filter((p) => {
        const hay = normalizeArabic(`${p.name} ${p.badge ?? ''}`);
        return terms.every((t) => hay.includes(t));
      })
      .sort((a, b) => Number(inStock(b)) - Number(inStock(a)));
  }, [all, q, settings.hide_out_of_stock]);

  return (
    <div className="container page">
      <h1 className="page-title">{q ? <>نتايج البحث عن «{q}»</> : 'بحث'}</h1>
      {error ? (
        <ErrorState onRetry={load} />
      ) : results === null ? (
        <Spinner />
      ) : results.length === 0 ? (
        <EmptyState
          icon="search"
          title={q ? 'مفيش نتايج' : 'اكتب اسم المنتج في خانة البحث'}
          text={q ? 'جرّب كلمة تانية، أو تصفّح الأقسام.' : undefined}
          action={
            <Link to="/" className="btn btn-outline">
              تصفّح الأقسام
            </Link>
          }
        />
      ) : (
        <>
          <p className="result-count">{results.length} منتج</p>
          <div className="product-grid">
            {results.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
