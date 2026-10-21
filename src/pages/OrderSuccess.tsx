import { useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router';
import { Icon } from '../components/Icon';
import { EmptyState } from '../components/ui';
import { money, setTitle, whatsappLink } from '../lib/format';
import { useStore } from '../lib/store';
import type { PlacedOrder } from '../lib/types';
import { LAST_ORDER_KEY } from './CheckoutPage';

export default function OrderSuccess() {
  const location = useLocation();
  const { settings } = useStore();

  const order = useMemo<PlacedOrder | null>(() => {
    const fromState = (location.state as { order?: PlacedOrder } | null)?.order;
    if (fromState) return fromState;
    try {
      const raw = sessionStorage.getItem(LAST_ORDER_KEY);
      return raw ? (JSON.parse(raw) as PlacedOrder) : null;
    } catch {
      return null;
    }
  }, [location.state]);

  useEffect(() => setTitle('تم استلام طلبك'), []);

  if (!order) {
    return (
      <div className="container page">
        <EmptyState
          icon="orders"
          title="مفيش طلب لعرضه"
          text="لو لسه عامل طلب، هنكلمك قريب لتأكيده."
          action={
            <Link to="/" className="btn btn-dark">
              ارجع للرئيسية
            </Link>
          }
        />
      </div>
    );
  }

  const waText = `أهلًا، عملت طلب رقم ${order.order_number} باسم ${order.customer_name}.`;

  return (
    <div className="container page narrow">
      <div className="success-head">
        <span className="success-icon">
          <Icon name="check" size={34} />
        </span>
        <h1 className="page-title">تم استلام طلبك</h1>
        <p className="page-sub">شكرًا يا {order.customer_name.split(' ')[0]}! هنكلمك على رقم <span dir="ltr">{order.phone}</span> لتأكيد الطلب.</p>
        <p className="order-number">
          رقم الطلب: <strong dir="ltr">{order.order_number}</strong>
        </p>
      </div>

      <section className="card summary" aria-label="ملخص الطلب">
        <h2 className="summary-title">ملخص الطلب</h2>
        <ul className="summary-items plain">
          {order.items.map((it, i) => (
            <li key={i}>
              <span className="summary-name">
                {it.product_name} × {it.quantity}
                {it.option_value && (
                  <small>
                    {it.option_label || 'الاختيار'}: {it.option_value}
                  </small>
                )}
              </span>
              <span>{money(it.line_total)}</span>
            </li>
          ))}
        </ul>
        <div className="summary-row">
          <span>إجمالي المنتجات</span>
          <span>{money(order.subtotal)}</span>
        </div>
        <div className="summary-row">
          <span>الشحن ({order.governorate})</span>
          <span>{order.shipping_fee != null ? money(order.shipping_fee) : 'يتحدد عند التأكيد'}</span>
        </div>
        <div className="summary-row total">
          <span>الإجمالي</span>
          <strong>{money(order.total)}</strong>
        </div>
        <div className="summary-row muted">
          <span>طريقة الدفع</span>
          <span>{order.payment_method}</span>
        </div>
        {order.payment_instructions && <p className="note">{order.payment_instructions}</p>}
        <div className="summary-row muted">
          <span>العنوان</span>
          <span>
            {order.city}، {order.address}
          </span>
        </div>
      </section>

      <div className="success-actions">
        {settings.whatsapp && (
          <a className="btn btn-dark btn-lg" href={whatsappLink(settings.whatsapp, waText)} target="_blank" rel="noopener noreferrer">
            <Icon name="whatsapp" size={20} /> ابعت رقم الطلب على واتساب
          </a>
        )}
        <Link to="/" className="btn btn-outline btn-lg">
          متابعة التسوق
        </Link>
      </div>
    </div>
  );
}
