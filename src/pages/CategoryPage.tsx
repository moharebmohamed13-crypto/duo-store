import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { ProductCard } from '../components/ProductCard';
import { Breadcrumbs, EmptyState, ErrorState, SkeletonGrid } from '../components/ui';
import { fetchCategoryProducts } from '../lib/api';
import { inStock, setTitle } from '../lib/format';
import { useStore } from '../lib/store';
import { CATEGORIES, isCategory, type Product } from '../lib/types';
import NotFound from './NotFound';

type Sort = 'newest' | 'price_asc' | 'price_desc';
const SORTS: { id: Sort; label: string }[] = [
  { id: 'newest', label: 'الأحدث' },
  { id: 'price_asc', label: 'السعر: من الأقل' },
  { id: 'price_desc', label: 'السعر: من الأعلى' },
];

export function sortProducts(list: Product[], sort: Sort) {
  const sorted = [...list].sort((a, b) => {
    if (sort === 'price_asc') return a.price - b.price;
    if (sort === 'price_desc') return b.price - a.price;
    return b.created_at.localeCompare(a.created_at);
  });
  // Available products first, keeping the chosen order inside each group.
  return [...sorted.filter(inStock), ...sorted.filter((p) => !inStock(p))];
}

export default function CategoryPage() {
  const { category } = useParams();
  const { settings } = useStore();
  const [params, setParams] = useSearchParams();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState(false);
  const info = CATEGORIES.find((c) => c.id === category);
  const sort = (SORTS.some((s) => s.id === params.get('sort')) ? params.get('sort') : 'newest') as Sort;

  const load = useCallback(() => {
    if (!isCategory(category)) return;
    setError(false);
    setProducts(null);
    fetchCategoryProducts(category)
      .then(setProducts)
      .catch(() => setError(true));
  }, [category]);

  useEffect(() => {
    setTitle(info?.name);
    load();
  }, [load, info?.name]);

  const visible = useMemo(() => {
    if (!products) return null;
    const list = settings.hide_out_of_stock ? products.filter(inStock) : products;
    return sortProducts(list, sort);
  }, [products, settings.hide_out_of_stock, sort]);

  if (!info) return <NotFound />;

  return (
    <div className="container page">
      <Breadcrumbs items={[{ to: '/', label: 'الرئيسية' }, { label: info.name }]} />
      <header className="page-head">
        <div>
          <h1 className="page-title">{info.name}</h1>
          <p className="page-sub">{info.tagline}</p>
        </div>
        {visible && visible.length > 1 && (
          <label className="sort-select">
            <span>ترتيب حسب</span>
            <select
              value={sort}
              onChange={(e) => {
                const next = new URLSearchParams(params);
                if (e.target.value === 'newest') next.delete('sort');
                else next.set('sort', e.target.value);
                setParams(next, { replace: true });
              }}
            >
              {SORTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </header>

      {error ? (
        <ErrorState onRetry={load} />
      ) : visible === null ? (
        <SkeletonGrid />
      ) : visible.length === 0 ? (
        <EmptyState
          title="مفيش منتجات هنا لسه"
          text="بنضيف منتجات جديدة قريب. شوف باقي الأقسام."
          action={
            <Link to="/" className="btn btn-outline">
              ارجع للرئيسية
            </Link>
          }
        />
      ) : (
        <>
          <p className="result-count">{visible.length} منتج</p>
          <div className="product-grid">
            {visible.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
