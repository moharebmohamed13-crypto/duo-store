import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Icon } from '../components/Icon';
import { ErrorState, ProductImage, Spinner } from '../components/ui';
import { fetchProduct } from '../lib/api';
import { setTitle, toLatinDigits } from '../lib/format';
import { supabase } from '../lib/supabase';
import { CATEGORIES, type Category, type Product } from '../lib/types';
import { removeImages, uploadImage } from './media';
import { AdminPageHead, errorText, Switch, useToast } from './ui';

interface Draft {
  name: string;
  category: Category;
  badge: string;
  short_description: string;
  description: string;
  price: string;
  compare_at_price: string;
  stock: string;
  is_available: boolean;
  is_visible: boolean;
  is_featured: boolean;
  featured_rank: string;
  images: string[];
  specs: { label: string; value: string }[];
  option_label: string;
  options: { value: string; price: string }[];
}

type Errors = Partial<Record<'name' | 'price' | 'compare_at_price' | 'stock' | 'options' | 'featured_rank', string>>;

const EMPTY: Draft = {
  name: '',
  category: 'perfumes',
  badge: '',
  short_description: '',
  description: '',
  price: '',
  compare_at_price: '',
  stock: '0',
  is_available: true,
  is_visible: true,
  is_featured: false,
  featured_rank: '0',
  images: [],
  specs: [],
  option_label: '',
  options: [],
};

function fromProduct(p: Product): Draft {
  return {
    name: p.name,
    category: p.category,
    badge: p.badge ?? '',
    short_description: p.short_description ?? '',
    description: p.description ?? '',
    price: String(p.price),
    compare_at_price: p.compare_at_price == null ? '' : String(p.compare_at_price),
    stock: String(p.stock),
    is_available: p.is_available,
    is_visible: p.is_visible,
    is_featured: p.is_featured,
    featured_rank: String(p.featured_rank),
    images: p.images,
    specs: p.specs,
    option_label: p.option_label ?? '',
    options: p.options.map((o) => ({ value: o.value, price: o.price == null ? '' : String(o.price) })),
  };
}

const num = (s: string) => {
  const t = toLatinDigits(s).replace(/,/g, '').trim();
  return t === '' ? null : Number(t);
};

export default function ProductForm() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const toast = useToast();
  const [draft, setDraft] = useState<Draft | null>(isNew ? EMPTY : null);
  const [loadError, setLoadError] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<{ done: number; total: number } | null>(null);
  const removed = useRef<string[]>([]);
  const uploadedThisSession = useRef<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTitle(isNew ? 'إضافة منتج' : 'تعديل منتج');
    if (isNew) return;
    fetchProduct(id!)
      .then((p) => (p ? setDraft(fromProduct(p)) : setLoadError(true)))
      .catch(() => setLoadError(true));
  }, [id, isNew]);

  if (loadError) return <ErrorState text="المنتج ده مش موجود أو حصلت مشكلة في التحميل." />;
  if (!draft) return <Spinner />;

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => (d ? { ...d, [key]: value } : d));
  const categoryInfo = CATEGORIES.find((c) => c.id === draft.category)!;

  const addSuggestedSpecs = () => {
    const existing = new Set(draft.specs.map((s) => s.label.trim()));
    const add = categoryInfo.specPresets.filter((l) => !existing.has(l)).map((label) => ({ label, value: '' }));
    set('specs', [...draft.specs, ...add]);
  };

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files).slice(0, 10);
    setUploading({ done: 0, total: list.length });
    const urls: string[] = [];
    for (const file of list) {
      try {
        const url = await uploadImage(file, 'products');
        urls.push(url);
        uploadedThisSession.current.push(url);
      } catch (e) {
        toast(`${file.name}: ${errorText(e)}`, 'error');
      }
      setUploading((u) => (u ? { ...u, done: u.done + 1 } : u));
    }
    setUploading(null);
    if (fileRef.current) fileRef.current.value = '';
    setDraft((d) => (d ? { ...d, images: [...d.images, ...urls] } : d));
  };

  const moveImage = (i: number, to: number) => {
    const imgs = [...draft.images];
    const [item] = imgs.splice(i, 1);
    imgs.splice(to, 0, item);
    set('images', imgs);
  };

  const removeImage = (i: number) => {
    removed.current.push(draft.images[i]);
    set('images', draft.images.filter((_, j) => j !== i));
  };

  const validate = (): Errors => {
    const e: Errors = {};
    if (!draft.name.trim()) e.name = 'اكتب اسم المنتج.';
    const price = num(draft.price);
    if (price == null || Number.isNaN(price) || price < 0) e.price = 'اكتب سعر صحيح.';
    const compare = num(draft.compare_at_price);
    if (compare != null && (Number.isNaN(compare) || (price != null && compare <= price)))
      e.compare_at_price = 'السعر قبل الخصم لازم يكون أكبر من السعر الحالي — أو سيبه فاضي لو مفيش خصم.';
    const stock = num(draft.stock);
    if (stock == null || !Number.isInteger(stock) || stock < 0) e.stock = 'اكتب عدد صحيح (0 أو أكتر).';
    const rank = num(draft.featured_rank);
    if (rank == null || !Number.isInteger(rank)) e.featured_rank = 'اكتب رقم صحيح.';
    const values = draft.options.map((o) => o.value.trim()).filter(Boolean);
    if (new Set(values).size !== values.length) e.options = 'في اختيارين بنفس الاسم.';
    if (draft.options.some((o) => o.price.trim() && (Number.isNaN(num(o.price)) || (num(o.price) ?? 0) < 0)))
      e.options = 'في سعر اختيار مش صحيح.';
    return e;
  };

  const save = async (ev: FormEvent) => {
    ev.preventDefault();
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length) {
      document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      toast('راجع الحقول المعلّمة بالأحمر.', 'error');
      return;
    }
    const options = draft.options
      .filter((o) => o.value.trim())
      .map((o) => ({ value: o.value.trim(), price: o.price.trim() ? num(o.price) : null }));
    const row = {
      name: draft.name.trim(),
      category: draft.category,
      badge: draft.badge.trim() || null,
      short_description: draft.short_description.trim() || null,
      description: draft.description.trim() || null,
      price: num(draft.price)!,
      compare_at_price: num(draft.compare_at_price),
      stock: num(draft.stock)!,
      is_available: draft.is_available,
      is_visible: draft.is_visible,
      is_featured: draft.is_featured,
      featured_rank: num(draft.featured_rank)!,
      images: draft.images,
      specs: draft.specs.filter((s) => s.label.trim() && s.value.trim()).map((s) => ({ label: s.label.trim(), value: s.value.trim() })),
      option_label: options.length ? draft.option_label.trim() || categoryInfo.optionPreset : null,
      options,
    };
    setSaving(true);
    const { error } = isNew ? await supabase.from('products').insert(row) : await supabase.from('products').update(row).eq('id', id!);
    setSaving(false);
    if (error) {
      toast(errorText(error), 'error');
      return;
    }
    removeImages(removed.current.filter((u) => !draft.images.includes(u)));
    navigate('/admin/products', { state: { flash: isNew ? 'اتضاف المنتج' : 'اتحفظت التعديلات' } });
  };

  const cancel = () => {
    // Drop photos uploaded in this visit that never got saved.
    removeImages(uploadedThisSession.current);
    navigate('/admin/products');
  };

  const invalid = (k: keyof Errors) => (errors[k] ? { 'aria-invalid': true as const, 'aria-describedby': `err-${k}` } : {});
  const errorMsg = (k: keyof Errors) =>
    errors[k] ? (
      <p id={`err-${k}`} className="field-error">
        {errors[k]}
      </p>
    ) : null;

  return (
    <form onSubmit={save} noValidate className="product-form">
      <AdminPageHead
        title={isNew ? 'إضافة منتج' : 'تعديل منتج'}
        actions={
          <>
            {!isNew && (
              <a href={`${import.meta.env.BASE_URL}p/${id}`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">
                <Icon name="external" size={18} /> عرض في المتجر
              </a>
            )}
            <button type="button" className="btn btn-ghost" onClick={cancel}>
              إلغاء
            </button>
            <button type="submit" className="btn btn-dark" disabled={saving || !!uploading}>
              {saving && <span className="spinner sm" aria-hidden="true" />}
              حفظ المنتج
            </button>
          </>
        }
      />

      <div className="form-grid">
        <div className="form-col">
          <section className="card form-card">
            <h2 className="card-title">البيانات الأساسية</h2>
            <div className="field">
              <label htmlFor="p-name">
                اسم المنتج <span className="req">*</span>
              </label>
              <input id="p-name" value={draft.name} onChange={(e) => set('name', e.target.value)} {...invalid('name')} />
              {errorMsg('name')}
            </div>
            <div className="field-row">
              <div className="field">
                <label htmlFor="p-cat">القسم</label>
                <select id="p-cat" value={draft.category} onChange={(e) => set('category', e.target.value as Category)}>
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="p-badge">
                  شارة <span className="opt">(اختياري)</span>
                </label>
                <input id="p-badge" maxLength={30} placeholder="مثلًا: جديد" value={draft.badge} onChange={(e) => set('badge', e.target.value)} />
              </div>
            </div>
            <div className="field">
              <label htmlFor="p-short">وصف قصير</label>
              <input id="p-short" maxLength={200} value={draft.short_description} onChange={(e) => set('short_description', e.target.value)} />
              <p className="help">سطر واحد بيظهر تحت السعر.</p>
            </div>
            <div className="field">
              <label htmlFor="p-desc">الوصف الكامل</label>
              <textarea id="p-desc" rows={5} value={draft.description} onChange={(e) => set('description', e.target.value)} />
              <p className="help">اكتب معلومات مؤكدة بس. لو المنتج بديل (Mirror) لعطر معروف، اكتب ده بوضوح ومتقولش إنه أصلي.</p>
            </div>
          </section>

          <section className="card form-card">
            <div className="card-head-row">
              <h2 className="card-title">الصور</h2>
              <span className="note">أول صورة هي الصورة الرئيسية</span>
            </div>
            <div className="image-grid">
              {draft.images.map((src, i) => (
                <div key={src} className="image-item">
                  <ProductImage src={src} alt={`صورة ${i + 1}`} category={draft.category} />
                  {i === 0 && <span className="tag">الرئيسية</span>}
                  <div className="image-actions">
                    {i > 0 && (
                      <button type="button" onClick={() => moveImage(i, 0)} title="خليها الرئيسية" aria-label="خليها الصورة الرئيسية">
                        <Icon name="star" size={16} />
                      </button>
                    )}
                    {i > 0 && (
                      <button type="button" onClick={() => moveImage(i, i - 1)} aria-label="قدّم الصورة">
                        <Icon name="chevronRight" size={16} />
                      </button>
                    )}
                    {i < draft.images.length - 1 && (
                      <button type="button" onClick={() => moveImage(i, i + 1)} aria-label="أخّر الصورة">
                        <Icon name="chevronLeft" size={16} />
                      </button>
                    )}
                    <button type="button" className="danger" onClick={() => removeImage(i)} aria-label="احذف الصورة">
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                </div>
              ))}
              <label className={uploading ? 'image-add is-busy' : 'image-add'}>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={(e) => onFiles(e.target.files)}
                  disabled={!!uploading}
                />
                {uploading ? (
                  <>
                    <span className="spinner" aria-hidden="true" />
                    <span>
                      جاري الرفع {uploading.done}/{uploading.total}
                    </span>
                  </>
                ) : (
                  <>
                    <Icon name="upload" size={24} />
                    <span>أضف صور</span>
                  </>
                )}
              </label>
            </div>
            <p className="help">الصور بتتصغّر تلقائيًا قبل الرفع علشان الموقع يفضل سريع.</p>
          </section>

          <section className="card form-card">
            <div className="card-head-row">
              <h2 className="card-title">التفاصيل</h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={addSuggestedSpecs}>
                <Icon name="plus" size={16} /> الحقول المقترحة لـ{categoryInfo.name}
              </button>
            </div>
            <p className="help">بتظهر في جدول «تفاصيل المنتج». الصفوف الفاضية مش هتتحفظ.</p>
            {draft.specs.map((s, i) => (
              <div key={i} className="pair-row">
                <input
                  aria-label="اسم المعلومة"
                  placeholder="مثلًا: الحجم"
                  value={s.label}
                  onChange={(e) => set('specs', draft.specs.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                />
                <input
                  aria-label="القيمة"
                  placeholder="مثلًا: 100 مل"
                  value={s.value}
                  onChange={(e) => set('specs', draft.specs.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
                />
                <button type="button" className="icon-btn danger" onClick={() => set('specs', draft.specs.filter((_, j) => j !== i))} aria-label="احذف الصف">
                  <Icon name="trash" size={18} />
                </button>
              </div>
            ))}
            <button type="button" className="btn btn-outline btn-sm" onClick={() => set('specs', [...draft.specs, { label: '', value: '' }])}>
              <Icon name="plus" size={16} /> صف جديد
            </button>
          </section>

          <section className="card form-card">
            <h2 className="card-title">الاختيارات (مقاسات / أحجام / ألوان)</h2>
            <p className="help">
              لو المنتج ليه أكتر من اختيار، العميل لازم يختار واحد قبل ما يضيفه للسلة. سيب السعر فاضي لو نفس سعر المنتج.
            </p>
            {draft.options.length > 0 && (
              <div className="field">
                <label htmlFor="p-optlabel">اسم الاختيار</label>
                <input
                  id="p-optlabel"
                  placeholder={categoryInfo.optionPreset}
                  value={draft.option_label}
                  onChange={(e) => set('option_label', e.target.value)}
                />
              </div>
            )}
            {draft.options.map((o, i) => (
              <div key={i} className="pair-row">
                <input
                  aria-label="الاختيار"
                  placeholder={draft.category === 'rings' ? 'مثلًا: 18' : 'مثلًا: 50 مل'}
                  value={o.value}
                  onChange={(e) => set('options', draft.options.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
                />
                <input
                  aria-label="سعر الاختيار (اختياري)"
                  placeholder="السعر (اختياري)"
                  inputMode="decimal"
                  value={o.price}
                  onChange={(e) => set('options', draft.options.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))}
                />
                <button type="button" className="icon-btn danger" onClick={() => set('options', draft.options.filter((_, j) => j !== i))} aria-label="احذف الاختيار">
                  <Icon name="trash" size={18} />
                </button>
              </div>
            ))}
            {errorMsg('options')}
            <button type="button" className="btn btn-outline btn-sm" onClick={() => set('options', [...draft.options, { value: '', price: '' }])}>
              <Icon name="plus" size={16} /> اختيار جديد
            </button>
          </section>
        </div>

        <div className="form-col side">
          <section className="card form-card">
            <h2 className="card-title">السعر والمخزون</h2>
            <div className="field">
              <label htmlFor="p-price">
                السعر (ج.م) <span className="req">*</span>
              </label>
              <input id="p-price" inputMode="decimal" dir="ltr" value={draft.price} onChange={(e) => set('price', e.target.value)} {...invalid('price')} />
              {errorMsg('price')}
            </div>
            <div className="field">
              <label htmlFor="p-compare">
                السعر قبل الخصم <span className="opt">(لو في خصم حقيقي بس)</span>
              </label>
              <input
                id="p-compare"
                inputMode="decimal"
                dir="ltr"
                value={draft.compare_at_price}
                onChange={(e) => set('compare_at_price', e.target.value)}
                {...invalid('compare_at_price')}
              />
              {errorMsg('compare_at_price')}
            </div>
            <div className="field">
              <label htmlFor="p-stock">الكمية في المخزون</label>
              <input id="p-stock" inputMode="numeric" dir="ltr" value={draft.stock} onChange={(e) => set('stock', e.target.value)} {...invalid('stock')} />
              {errorMsg('stock')}
              <p className="help">بتقل تلقائيًا مع كل طلب، وبترجع لو الطلب اتلغى.</p>
            </div>
            <Switch
              checked={draft.is_available}
              onChange={(v) => set('is_available', v)}
              label="متاح للبيع"
              hint="لو قفلته هيظهر «غير متاح» حتى لو في مخزون."
            />
          </section>

          <section className="card form-card">
            <h2 className="card-title">الظهور</h2>
            <Switch checked={draft.is_visible} onChange={(v) => set('is_visible', v)} label="ظاهر في المتجر" hint="المنتج المخفي مش بيظهر للعملاء خالص." />
            <Switch
              checked={draft.is_featured}
              onChange={(v) => set('is_featured', v)}
              label="في «الأكثر طلبًا»"
              hint="بيظهر في الصفحة الرئيسية لو متاح."
            />
            {draft.is_featured && (
              <div className="field">
                <label htmlFor="p-rank">الترتيب في «الأكثر طلبًا»</label>
                <input
                  id="p-rank"
                  inputMode="numeric"
                  dir="ltr"
                  value={draft.featured_rank}
                  onChange={(e) => set('featured_rank', e.target.value)}
                  {...invalid('featured_rank')}
                />
                {errorMsg('featured_rank')}
                <p className="help">الرقم الأصغر بيظهر الأول.</p>
              </div>
            )}
          </section>

          <div className="form-actions-bottom">
            <button type="submit" className="btn btn-dark btn-block btn-lg" disabled={saving || !!uploading}>
              {saving && <span className="spinner sm" aria-hidden="true" />}
              حفظ المنتج
            </button>
            <Link to="/admin/products" className="btn btn-ghost btn-block" onClick={(e) => (e.preventDefault(), cancel())}>
              إلغاء
            </Link>
          </div>
        </div>
      </div>
    </form>
  );
}
