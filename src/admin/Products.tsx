import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Icon } from '../components/Icon';
import { EmptyState, ErrorState, ProductImage, Spinner } from '../components/ui';
import { normalizeProduct } from '../lib/api';
import { inStock, money, normalizeArabic, setTitle } from '../lib/format';
import { supabase } from '../lib/supabase';
import { CATEGORIES, categoryName, type Product } from '../lib/types';
import { removeImages } from './media';
import { AdminPageHead, ConfirmDialog, errorText, useToast } from './ui';

type Filter = 'all' | 'visible' | 'hidden' | 'out' | 'featured';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'كل الحالات' },
  { id: 'visible', label: 'ظاهر في المتجر' },
  { id: 'hidden', label: 'مخفي' },
  { id: 'out', label: 'غير متاح / نفد' },
  { id: 'featured', label: 'في «الأكثر طلبًا»' },
];

export default function Products() {
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState(false);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('all');
  const [filter, setFilter] = useState<Filter>('all');
  const [toDelete, setToDelete] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(() => {
    setError(false);
    supabase
      .from('products')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) setError(true);
        else setProducts((data as Product[]).map(normalizeProduct));
      });
  }, []);

  useEffect(() => {
    setTitle('المنتجات');
    load();
  }, [load]);

  // Message passed from the product form after saving.
  useEffect(() => {
    const flash = (location.state as { flash?: string } | null)?.flash;
    if (flash) {
      toast(flash);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location, navigate, toast]);

  const list = useMemo(() => {
    if (!products) return null;
    const terms = normalizeArabic(q).split(/\s+/).filter(Boolean);
    return products.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (filter === 'visible' && !p.is_visible) return false;
      if (filter === 'hidden' && p.is_visible) return false;
      if (filter === 'out' && inStock(p)) return false;
      if (filter === 'featured' && !p.is_featured) return false;
      if (terms.length) {
        const hay = normalizeArabic(`${p.name} ${p.badge ?? ''}`);
        if (!terms.every((t) => hay.includes(t))) return false;
      }
      return true;
    });
  }, [products, q, category, filter]);

  const featuredCount = products?.filter((p) => p.is_featured && p.is_visible && inStock(p)).length ?? 0;

  const patch = async (p: Product, changes: Partial<Product>, message: string) => {
    setProducts((list) => list?.map((x) => (x.id === p.id ? { ...x, ...changes } : x)) ?? null);
    const { error } = await supabase.from('products').update(changes).eq('id', p.id);
    if (error) {
      setProducts((list) => list?.map((x) => (x.id === p.id ? p : x)) ?? null);
      toast(errorText(error), 'error');
    } else toast(message);
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    const { error } = await supabase.from('products').delete().eq('id', toDelete.id);
    setDeleting(false);
    if (error) {
      toast(errorText(error), 'error');
      return;
    }
    removeImages(toDelete.images);
    setProducts((list) => list?.filter((x) => x.id !== toDelete.id) ?? null);
    toast(`اتحذف «${toDelete.name}»`);
    setToDelete(null);
  };

  return (
    <>
      <AdminPageHead
        title="المنتجات"
        sub={products ? `${products.length} منتج · ${featuredCount} ظاهر في «الأكثر طلبًا» (الرئيسية بتعرض أول 8)` : undefined}
        actions={
          <Link to="/admin/products/new" className="btn btn-dark">
            <Icon name="plus" size={18} /> إضافة منتج
          </Link>
        }
      />

      <div className="toolbar card">
        <label className="toolbar-search">
          <Icon name="search" size={18} />
          <input type="search" placeholder="ابحث باسم المنتج" value={q} onChange={(e) => setQ(e.target.value)} aria-label="ابحث باسم المنتج" />
        </label>
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="القسم">
          <option value="all">كل الأقسام</option>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select value={filter} onChange={(e) => setFilter(e.target.value as Filter)} aria-label="الحالة">
          {FILTERS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <ErrorState onRetry={load} />
      ) : list === null ? (
        <Spinner />
      ) : list.length === 0 ? (
        <EmptyState
          title={products?.length ? 'مفيش منتجات بالبحث ده' : 'لسه مفيش منتجات'}
          action={
            !products?.length && (
              <Link to="/admin/products/new" className="btn btn-dark">
                أضف أول منتج
              </Link>
            )
          }
        />
      ) : (
        <div className="table-wrap card">
          <table className="data-table product-table">
            <thead>
              <tr>
                <th scope="col">المنتج</th>
                <th scope="col">القسم</th>
                <th scope="col">السعر</th>
                <th scope="col">المخزون</th>
                <th scope="col">الحالة</th>
                <th scope="col">
                  <span className="sr-only">إجراءات</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className={p.is_visible ? undefined : 'is-muted'}>
                  <td data-label="المنتج">
                    <Link to={`/admin/products/${p.id}`} className="row-product">
                      <span className="row-thumb">
                        <ProductImage src={p.images[0]} alt="" category={p.category} />
                      </span>
                      <span>
                        <strong>{p.name}</strong>
                        {p.badge && <small>{p.badge}</small>}
                      </span>
                    </Link>
                  </td>
                  <td data-label="القسم">{categoryName(p.category)}</td>
                  <td data-label="السعر">
                    {money(p.price)}
                    {p.compare_at_price != null && (
                      <small className="muted-block">
                        <s>{money(p.compare_at_price)}</s>
                      </small>
                    )}
                  </td>
                  <td data-label="المخزون">
                    <span className={p.stock === 0 ? 'text-danger' : p.stock <= 3 ? 'text-warn' : undefined}>{p.stock}</span>
                  </td>
                  <td data-label="الحالة">
                    <span className="pills">
                      {!p.is_visible ? <span className="pill pill-muted">مخفي</span> : <span className="pill pill-delivered">ظاهر</span>}
                      {!inStock(p) && <span className="pill pill-cancelled">غير متاح</span>}
                      {p.is_featured && <span className="pill pill-gold">الأكثر طلبًا</span>}
                    </span>
                  </td>
                  <td className="row-actions">
                    <button
                      type="button"
                      className={p.is_featured ? 'icon-btn is-on' : 'icon-btn'}
                      onClick={() =>
                        patch(p, { is_featured: !p.is_featured }, p.is_featured ? 'اتشال من «الأكثر طلبًا»' : 'اتضاف لـ «الأكثر طلبًا»')
                      }
                      aria-label={p.is_featured ? `شيل ${p.name} من الأكثر طلبًا` : `ضيف ${p.name} للأكثر طلبًا`}
                      aria-pressed={p.is_featured}
                      title="الأكثر طلبًا"
                    >
                      <Icon name="star" size={20} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => patch(p, { is_visible: !p.is_visible }, p.is_visible ? 'المنتج اتخفى من المتجر' : 'المنتج ظاهر في المتجر')}
                      aria-label={p.is_visible ? `اخفي ${p.name}` : `اظهر ${p.name}`}
                      title={p.is_visible ? 'اخفي' : 'اظهر'}
                    >
                      <Icon name={p.is_visible ? 'eye' : 'eyeOff'} size={20} />
                    </button>
                    <Link to={`/admin/products/${p.id}`} className="icon-btn" aria-label={`عدّل ${p.name}`} title="تعديل">
                      <Icon name="edit" size={20} />
                    </Link>
                    <button type="button" className="icon-btn danger" onClick={() => setToDelete(p)} aria-label={`احذف ${p.name}`} title="حذف">
                      <Icon name="trash" size={20} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {toDelete && (
        <ConfirmDialog
          title={`حذف «${toDelete.name}»؟`}
          text="المنتج هيتشال نهائيًا مع صوره. الطلبات القديمة اللي فيه هتفضل محفوظة. لو عايز توقفه مؤقتًا استخدم «إخفاء» بدل الحذف."
          confirmLabel="احذف المنتج"
          danger
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </>
  );
}
