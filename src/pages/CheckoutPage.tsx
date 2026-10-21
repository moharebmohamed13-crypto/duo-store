import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Icon } from '../components/Icon';
import { Breadcrumbs, EmptyState, ProductImage } from '../components/ui';
import { fetchProductsByIds } from '../lib/api';
import { useCart } from '../lib/cart';
import { isValidPhone, money, normalizePhone, setTitle } from '../lib/format';
import { useStore } from '../lib/store';
import { supabase } from '../lib/supabase';
import type { PlacedOrder } from '../lib/types';

interface FormState {
  name: string;
  phone: string;
  zoneId: string;
  city: string;
  address: string;
  landmark: string;
  notes: string;
  payment: string;
}

type Errors = Partial<Record<keyof FormState, string>>;

const DRAFT_KEY = 'duo_checkout_draft';
export const LAST_ORDER_KEY = 'duo_last_order';

const EMPTY: FormState = { name: '', phone: '', zoneId: '', city: '', address: '', landmark: '', notes: '', payment: '' };

function readDraft(): FormState {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    return raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

function validate(f: FormState, hasPayment: boolean): Errors {
  const e: Errors = {};
  if (f.name.trim().length < 2) e.name = 'اكتب اسمك.';
  if (!f.phone.trim()) e.phone = 'اكتب رقم الموبايل.';
  else if (!isValidPhone(f.phone)) e.phone = 'اكتب رقم موبايل مصري صحيح: 11 رقم يبدأ بـ 01.';
  if (!f.zoneId) e.zoneId = 'اختار المحافظة.';
  if (f.city.trim().length < 2) e.city = 'اكتب المدينة أو المنطقة.';
  if (f.address.trim().length < 5) e.address = 'اكتب العنوان بالتفصيل: الشارع، رقم العمارة، الدور، الشقة.';
  if (hasPayment && !f.payment) e.payment = 'اختار طريقة الدفع.';
  return e;
}

const FIELD_ORDER: (keyof FormState)[] = ['name', 'phone', 'zoneId', 'city', 'address', 'payment'];

function serverMessage(code: string, detail?: string): { text: string; field?: keyof FormState } {
  switch (code) {
    case 'invalid_name':
      return { text: 'اكتب اسمك.', field: 'name' };
    case 'invalid_phone':
      return { text: 'رقم الموبايل مش صحيح.', field: 'phone' };
    case 'invalid_zone':
      return { text: 'المحافظة دي مش متاحة للتوصيل دلوقتي. اختار محافظة تانية أو كلّمنا.', field: 'zoneId' };
    case 'invalid_city':
      return { text: 'اكتب المدينة أو المنطقة.', field: 'city' };
    case 'invalid_address':
      return { text: 'اكتب العنوان بالتفصيل.', field: 'address' };
    case 'invalid_payment':
      return { text: 'طريقة الدفع دي مش متاحة دلوقتي. اختار طريقة تانية.', field: 'payment' };
    case 'invalid_notes':
      return { text: 'الملاحظات أطول من اللازم. اختصرها شوية.' };
    case 'out_of_stock':
      return { text: `الكمية المطلوبة من «${detail}» مش متاحة دلوقتي. عدّل الكمية في السلة وجرّب تاني.` };
    case 'product_unavailable':
      return { text: 'في منتج في السلة مبقاش متاح. ارجع للسلة واحذفه.' };
    case 'invalid_option':
      return { text: `الاختيار المحدد لـ «${detail}» مبقاش متاح. ارجع للسلة وعدّله.` };
    case 'too_many_orders':
      return { text: 'اتعمل طلبات كتير من الرقم ده في آخر ساعة. لو محتاج مساعدة كلّمنا على واتساب.' };
    case 'empty_cart':
      return { text: 'السلة فاضية.' };
    default:
      return { text: 'معرفناش نبعت الطلب. اتأكد من الإنترنت وجرّب تاني — بياناتك لسه زي ما هي.' };
  }
}

export default function CheckoutPage() {
  const cart = useCart();
  const { settings, zones, loaded } = useStore();
  const navigate = useNavigate();
  const [form, setForm] = useState<FormState>(readDraft);
  const [errors, setErrors] = useState<Errors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);

  const methods = settings.payment_methods.filter((m) => m.enabled);
  const zone = zones.find((z) => String(z.id) === form.zoneId) ?? null;
  const fee = zone?.fee ?? null;
  const total = cart.subtotal + (fee ?? 0);
  const hasGone = cart.lines.some((l) => l.maxQty === 0);

  useEffect(() => setTitle('إتمام الطلب'), []);

  // Pick the only payment method automatically.
  useEffect(() => {
    if (methods.length === 1 && form.payment !== methods[0].id) setForm((f) => ({ ...f, payment: methods[0].id }));
  }, [methods, form.payment]);

  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(form));
    } catch {
      /* ignore */
    }
  }, [form]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const focusField = (field: keyof FormState) => {
    const el = document.querySelector<HTMLElement>(`[data-field="${field}"]`);
    el?.focus();
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };

  const payload = useMemo(
    () => cart.lines.map((l) => ({ product_id: l.productId, option: l.option, quantity: l.quantity, name: l.name })),
    [cart.lines],
  );

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitError(null);
    const errs = validate(form, methods.length > 0);
    setErrors(errs);
    const first = FIELD_ORDER.find((k) => errs[k]);
    if (first) {
      focusField(first);
      return;
    }
    setSubmitting(true);
    const { data, error } = await supabase.rpc('place_order', {
      p_customer: {
        name: form.name.trim(),
        phone: normalizePhone(form.phone),
        zone_id: Number(form.zoneId),
        city: form.city.trim(),
        address: form.address.trim(),
        landmark: form.landmark.trim(),
        notes: form.notes.trim(),
        payment_method: form.payment,
      },
      p_items: payload,
    });
    setSubmitting(false);

    if (error) {
      const msg = serverMessage(error.message, error.details ?? undefined);
      setSubmitError(msg.text);
      if (msg.field) {
        setErrors((x) => ({ ...x, [msg.field!]: msg.text }));
        focusField(msg.field);
      } else {
        errorRef.current?.focus();
      }
      if (['out_of_stock', 'product_unavailable', 'invalid_option'].includes(error.message)) {
        fetchProductsByIds([...new Set(cart.lines.map((l) => l.productId))]).then(cart.sync).catch(() => {});
      }
      return;
    }

    const order = data as PlacedOrder;
    try {
      sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify(order));
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      /* ignore */
    }
    cart.clear();
    navigate('/order/success', { replace: true, state: { order } });
  };

  if (cart.lines.length === 0) {
    return (
      <div className="container page">
        <EmptyState
          icon="bag"
          title="السلة فاضية"
          text="ضيف منتجات للسلة الأول علشان تكمل الطلب."
          action={
            <Link to="/" className="btn btn-dark">
              ابدأ التسوق
            </Link>
          }
        />
      </div>
    );
  }

  const fieldProps = (key: keyof FormState) => ({
    id: `f-${key}`,
    'data-field': key,
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': errors[key] ? `e-${key}` : undefined,
  });
  const err = (key: keyof FormState) =>
    errors[key] ? (
      <p id={`e-${key}`} className="field-error">
        {errors[key]}
      </p>
    ) : null;

  return (
    <div className="container page">
      <Breadcrumbs items={[{ to: '/cart', label: 'السلة' }, { label: 'إتمام الطلب' }]} />
      <h1 className="page-title">إتمام الطلب</h1>

      <form className="checkout-layout" onSubmit={submit} noValidate>
        <div className="checkout-form card">
          <h2 className="card-title">بيانات التوصيل</h2>
          <p className="note">مش محتاج تعمل حساب. هنستخدم البيانات دي لتوصيل الطلب بس.</p>

          <div className="field-grid">
            <div className="field">
              <label htmlFor="f-name">
                الاسم <span className="req">*</span>
              </label>
              <input {...fieldProps('name')} autoComplete="name" value={form.name} onChange={(e) => set('name', e.target.value)} />
              {err('name')}
            </div>
            <div className="field">
              <label htmlFor="f-phone">
                رقم الموبايل <span className="req">*</span>
              </label>
              <input
                {...fieldProps('phone')}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                dir="ltr"
                placeholder="01xxxxxxxxx"
                value={form.phone}
                onChange={(e) => set('phone', e.target.value)}
              />
              {err('phone')}
            </div>
            <div className="field">
              <label htmlFor="f-zoneId">
                المحافظة <span className="req">*</span>
              </label>
              <select {...fieldProps('zoneId')} value={form.zoneId} onChange={(e) => set('zoneId', e.target.value)} disabled={!loaded}>
                <option value="">{loaded ? 'اختار المحافظة' : 'جاري التحميل…'}</option>
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                    {z.fee != null ? ` — شحن ${money(z.fee)}` : ''}
                  </option>
                ))}
              </select>
              {err('zoneId')}
            </div>
            <div className="field">
              <label htmlFor="f-city">
                المدينة / المنطقة <span className="req">*</span>
              </label>
              <input {...fieldProps('city')} autoComplete="address-level2" value={form.city} onChange={(e) => set('city', e.target.value)} />
              {err('city')}
            </div>
            <div className="field span-2">
              <label htmlFor="f-address">
                العنوان بالتفصيل <span className="req">*</span>
              </label>
              <textarea
                {...fieldProps('address')}
                rows={2}
                autoComplete="street-address"
                placeholder="الشارع، رقم العمارة، الدور، الشقة"
                value={form.address}
                onChange={(e) => set('address', e.target.value)}
              />
              {err('address')}
            </div>
            <div className="field span-2">
              <label htmlFor="f-landmark">
                علامة مميزة <span className="opt">(اختياري)</span>
              </label>
              <input id="f-landmark" placeholder="مثلًا: جنب صيدلية…" value={form.landmark} onChange={(e) => set('landmark', e.target.value)} />
            </div>
            <div className="field span-2">
              <label htmlFor="f-notes">
                ملاحظات على الطلب <span className="opt">(اختياري)</span>
              </label>
              <textarea id="f-notes" rows={2} value={form.notes} onChange={(e) => set('notes', e.target.value)} />
            </div>
          </div>

          <fieldset className="pay-group" data-field="payment" tabIndex={-1} aria-describedby={errors.payment ? 'e-payment' : undefined}>
            <legend className="card-title">طريقة الدفع</legend>
            {methods.length === 0 ? (
              <p className="note">هنتفق معاك على طريقة الدفع لما نكلمك لتأكيد الطلب.</p>
            ) : (
              methods.map((m) => (
                <label key={m.id} className={form.payment === m.id ? 'pay-option active' : 'pay-option'}>
                  <input type="radio" name="payment" value={m.id} checked={form.payment === m.id} onChange={() => set('payment', m.id)} />
                  <span>
                    <strong>{m.name}</strong>
                    {m.instructions && form.payment === m.id && <small>{m.instructions}</small>}
                  </span>
                </label>
              ))
            )}
            {err('payment')}
          </fieldset>
        </div>

        <aside className="summary card" aria-label="ملخص الطلب">
          <h2 className="summary-title">ملخص الطلب</h2>
          <ul className="summary-items">
            {cart.lines.map((l) => (
              <li key={l.key}>
                <span className="summary-thumb">
                  <ProductImage src={l.image} alt="" category={l.category} />
                  <span className="summary-qty">{l.quantity}</span>
                </span>
                <span className="summary-name">
                  {l.name}
                  {l.option && <small>{l.option}</small>}
                </span>
                <span>{money(l.price * l.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="summary-row">
            <span>إجمالي المنتجات</span>
            <span>{money(cart.subtotal)}</span>
          </div>
          <div className="summary-row">
            <span>الشحن{zone ? ` (${zone.name})` : ''}</span>
            <span>{!zone ? 'اختار المحافظة' : fee != null ? money(fee) : 'يتحدد عند التأكيد'}</span>
          </div>
          <div className="summary-row total">
            <span>الإجمالي</span>
            <strong>{money(total)}</strong>
          </div>
          {zone && fee == null && <p className="note">مصاريف الشحن للمحافظة دي هنقولك عليها لما نكلمك للتأكيد.</p>}

          <div ref={errorRef} tabIndex={-1} aria-live="assertive">
            {submitError && (
              <p className="form-alert" role="alert">
                <Icon name="alert" size={18} /> {submitError}
              </p>
            )}
          </div>

          {hasGone ? (
            <Link to="/cart" className="btn btn-dark btn-block btn-lg">
              في منتجات مبقتش متاحة — راجع السلة
            </Link>
          ) : (
            <button type="submit" className="btn btn-dark btn-block btn-lg" disabled={submitting}>
              {submitting ? (
                <>
                  <span className="spinner sm" aria-hidden="true" /> جاري إرسال الطلب…
                </>
              ) : (
                'تأكيد الطلب'
              )}
            </button>
          )}
          <p className="note center">بالضغط على «تأكيد الطلب» بنستلم طلبك ونكلمك لتأكيده.</p>
        </aside>
      </form>
    </div>
  );
}
