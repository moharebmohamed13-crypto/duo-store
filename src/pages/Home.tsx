import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { CategoryArt } from '../components/CategoryArt';
import { Icon } from '../components/Icon';
import { ProductCard } from '../components/ProductCard';
import { ErrorState, SkeletonGrid } from '../components/ui';
import { fetchFeatured } from '../lib/api';
import { setTitle, whatsappLink } from '../lib/format';
import { useStore } from '../lib/store';
import { CATEGORIES, type Product } from '../lib/types';

export function InfoStrip() {
  const { settings } = useStore();
  const methods = settings.payment_methods.filter((m) => m.enabled).map((m) => m.name);
  return (
    <section className="info-strip" aria-label="معلومات الطلب">
      <div className="container info-grid">
        <Link to="/shipping" className="info-item">
          <Icon name="truck" size={26} />
          <span>
            <strong>الشحن والتوصيل</strong>
            <small>{settings.shipping_note || 'مصاريف الشحن بتظهر حسب المحافظة قبل التأكيد.'}</small>
          </span>
        </Link>
        <div className="info-item">
          <Icon name="card" size={26} />
          <span>
            <strong>طرق الدفع</strong>
            <small>{methods.length ? methods.join('، ') : 'الدفع عند الاستلام'}</small>
          </span>
        </div>
        <Link to="/returns" className="info-item">
          <Icon name="refresh" size={26} />
          <span>
            <strong>الاستبدال والاسترجاع</strong>
            <small>اعرف السياسة والشروط</small>
          </span>
        </Link>
        {settings.whatsapp ? (
          <a href={whatsappLink(settings.whatsapp)} target="_blank" rel="noopener noreferrer" className="info-item">
            <Icon name="whatsapp" size={26} />
            <span>
              <strong>تواصل معنا</strong>
              <small>كلّمنا على واتساب</small>
            </span>
          </a>
        ) : (
          <Link to="/contact" className="info-item">
            <Icon name="chat" size={26} />
            <span>
              <strong>تواصل معنا</strong>
              <small>كل طرق التواصل</small>
            </span>
          </Link>
        )}
      </div>
    </section>
  );
}

export default function Home() {
  const { settings } = useStore();
  const [featured, setFeatured] = useState<Product[] | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(() => {
    setError(false);
    fetchFeatured(8)
      .then(setFeatured)
      .catch(() => setError(true));
  }, []);

  useEffect(() => {
    setTitle();
    load();
  }, [load]);

  return (
    <>
      <section className={settings.hero_image_url ? 'hero has-image' : 'hero'}>
        {settings.hero_image_url && <img className="hero-img" src={settings.hero_image_url} alt="" fetchPriority="high" />}
        <div className="container hero-inner">
          <h1 className="hero-brand" dir="ltr">
            {settings.store_name}
          </h1>
          <p className="hero-title">{settings.hero_title || 'اختار اللي يناسب ذوقك'}</p>
          <a href="#categories" className="btn btn-gold">
            تسوق الآن
          </a>
        </div>
      </section>

      <section id="categories" className="section container" aria-labelledby="cat-title">
        <h2 id="cat-title" className="section-title">
          الأقسام
        </h2>
        <div className="category-grid">
          {CATEGORIES.map((c) => {
            const img = settings.category_images?.[c.id];
            return (
              <Link key={c.id} to={`/c/${c.id}`} className="category-card">
                <span className="category-media">
                  {img ? <img src={img} alt="" loading="lazy" /> : <CategoryArt category={c.id} />}
                </span>
                <span className="category-name">{c.name}</span>
              </Link>
            );
          })}
        </div>
      </section>

      {(featured === null || featured.length > 0 || error) && (
        <section className="section container" aria-labelledby="featured-title">
          <h2 id="featured-title" className="section-title">
            الأكثر طلبًا
          </h2>
          {error ? (
            <ErrorState onRetry={load} />
          ) : featured === null ? (
            <SkeletonGrid count={4} />
          ) : (
            <div className="product-grid">
              {featured.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </section>
      )}

      <InfoStrip />
    </>
  );
}
