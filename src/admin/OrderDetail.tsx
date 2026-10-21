import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Icon } from '../components/Icon';
import { ErrorState, Spinner } from '../components/ui';
import { dateTime, money, setTitle, toLatinDigits, whatsappLink } from '../lib/format';
import { useStore } from '../lib/store';
import { supabase } from '../lib/supabase';
import { statusLabel, type Order, type OrderStatus } from '../lib/types';
import { StatusSelect } from './Orders';
import { AdminPageHead, errorText, StatusPill, useToast } from './ui';

export default function OrderDetail() {
  const { id = '' } = useParams();
  const toast = useToast();
  const { settings } = useStore();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState(false);
  const [notes, setNotes] = useState('');
  const [fee, setFee] = useState('');
  const [saving, setSaving] = useState<'status' | 'notes' | 'fee' | null>(null);

  const load = useCallback(() => {
    setError(false);
    supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('id', id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error || !data) return setError(true);
        const o = data as Order;
        setOrder(o);
        setNotes(o.admin_notes ?? '');
        setFee(o.shipping_fee == null ? '' : String(o.shipping_fee));
        setTitle(`طلب ${o.order_number}`);
      });
  }, [id]);

  useEffect(load, [load]);

  if (error) return <ErrorState text="الطلب ده مش موجود أو حصلت مشكلة في التحميل." onRetry={load} />;
  if (!order) return <Spinner />;

  const update = async (changes: Partial<Order>, what: 'status' | 'notes' | 'fee', message: string) => {
    setSaving(what);
    const { data, error } = await supabase.from('orders').update(changes).eq('id', order.id).select('*, order_items(*)').single();
    setSaving(null);
    if (error) return toast(errorText(error), 'error');
    setOrder(data as Order);
    toast(message);
  };

  const saveFee = () => {
    const t = toLatinDigits(fee).trim();
    const value = t === '' ? null : Number(t);
    if (value != null && (Number.isNaN(value) || value < 0)) return toast('اكتب مبلغ شحن صحيح.', 'error');
    update(
      { shipping_fee: value, total: Number(order.subtotal) + (value ?? 0) },
      'fee',
      'اتحدّثت مصاريف الشحن والإجمالي',
    );
  };

  const greeting = `أهلًا ${order.customer_name}، معاك ${settings.store_name} بخصوص طلبك رقم ${order.order_number} بإجمالي ${money(order.total)}.`;

  return (
    <>
      <AdminPageHead
        title={`طلب ${order.order_number}`}
        sub={dateTime(order.created_at)}
        actions={
          <>
            <Link to="/admin/orders" className="btn btn-ghost">
              كل الطلبات
            </Link>
            <button type="button" className="btn btn-outline" onClick={() => window.print()}>
              <Icon name="printer" size={18} /> طباعة
            </button>
          </>
        }
      />

      <div className="order-grid">
        <div className="form-col">
          <section className="card form-card">
            <div className="card-head-row">
              <h2 className="card-title">حالة الطلب</h2>
              <StatusPill status={order.status} />
            </div>
            <div className="status-row">
              <StatusSelect
                value={order.status}
                onChange={(s: OrderStatus) => update({ status: s }, 'status', `الحالة: ${statusLabel(s)}`)}
                label="غيّر حالة الطلب"
                disabled={saving === 'status'}
              />
              {saving === 'status' && <span className="spinner sm dark" aria-hidden="true" />}
            </div>
            <p className="help">لما تخلي الطلب «ملغي» الكميات بترجع للمخزون تلقائيًا.</p>
          </section>

          <section className="card form-card">
            <h2 className="card-title">المنتجات</h2>
            <div className="table-wrap">
              <table className="data-table items-table">
                <thead>
                  <tr>
                    <th scope="col">المنتج</th>
                    <th scope="col">السعر</th>
                    <th scope="col">الكمية</th>
                    <th scope="col">الإجمالي</th>
                  </tr>
                </thead>
                <tbody>
                  {(order.order_items ?? []).map((it, i) => (
                    <tr key={it.id ?? i}>
                      <td data-label="المنتج">
                        {it.product_id ? <Link to={`/admin/products/${it.product_id}`}>{it.product_name}</Link> : it.product_name}
                        {it.option_value && (
                          <small className="muted-block">
                            {it.option_label || 'الاختيار'}: {it.option_value}
                          </small>
                        )}
                      </td>
                      <td data-label="السعر">{money(it.unit_price)}</td>
                      <td data-label="الكمية">{it.quantity}</td>
                      <td data-label="الإجمالي">{money(it.line_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="totals">
              <div className="summary-row">
                <span>إجمالي المنتجات</span>
                <span>{money(order.subtotal)}</span>
              </div>
              <div className="summary-row">
                <span>الشحن ({order.governorate})</span>
                <span>{order.shipping_fee != null ? money(order.shipping_fee) : 'لسه متحددش'}</span>
              </div>
              <div className="summary-row total">
                <span>الإجمالي النهائي</span>
                <strong>{money(order.total)}</strong>
              </div>
              <div className="summary-row muted">
                <span>طريقة الدفع</span>
                <span>{order.payment_method_label}</span>
              </div>
            </div>
            <div className="fee-edit no-print">
              <label htmlFor="fee">تعديل مصاريف الشحن</label>
              <div className="inline-form">
                <input id="fee" inputMode="decimal" dir="ltr" value={fee} onChange={(e) => setFee(e.target.value)} placeholder="مثلًا 60" />
                <button type="button" className="btn btn-outline" onClick={saveFee} disabled={saving === 'fee'}>
                  حفظ
                </button>
              </div>
            </div>
          </section>
        </div>

        <div className="form-col side">
          <section className="card form-card">
            <h2 className="card-title">العميل</h2>
            <dl className="info-list">
              <div>
                <dt>الاسم</dt>
                <dd>{order.customer_name}</dd>
              </div>
              <div>
                <dt>الموبايل</dt>
                <dd dir="ltr">{order.phone}</dd>
              </div>
              <div>
                <dt>المحافظة</dt>
                <dd>{order.governorate}</dd>
              </div>
              <div>
                <dt>المدينة / المنطقة</dt>
                <dd>{order.city}</dd>
              </div>
              <div>
                <dt>العنوان</dt>
                <dd>{order.address}</dd>
              </div>
              {order.landmark && (
                <div>
                  <dt>علامة مميزة</dt>
                  <dd>{order.landmark}</dd>
                </div>
              )}
            </dl>
            <div className="contact-actions no-print">
              <a className="btn btn-dark btn-sm" href={whatsappLink(order.phone, greeting)} target="_blank" rel="noopener noreferrer">
                <Icon name="whatsapp" size={18} /> واتساب
              </a>
              <a className="btn btn-outline btn-sm" href={`tel:${order.phone}`}>
                <Icon name="phone" size={18} /> اتصال
              </a>
            </div>
          </section>

          <section className="card form-card">
            <h2 className="card-title">ملاحظات العميل</h2>
            <p className={order.notes ? 'pre' : 'note'}>{order.notes || 'مفيش ملاحظات.'}</p>
          </section>

          <section className="card form-card no-print">
            <h2 className="card-title">ملاحظات داخلية</h2>
            <p className="help">بتظهر ليك بس، العميل مش بيشوفها.</p>
            <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} aria-label="ملاحظات داخلية" />
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => update({ admin_notes: notes.trim() || null }, 'notes', 'اتحفظت الملاحظات')}
              disabled={saving === 'notes'}
            >
              حفظ الملاحظات
            </button>
          </section>
        </div>
      </div>
    </>
  );
}
