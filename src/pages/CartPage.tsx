import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Icon } from '../components/Icon';
import { EmptyState, ProductImage, QuantityStepper } from '../components/ui';
import { fetchProductsByIds } from '../lib/api';
import { useCart } from '../lib/cart';
import { money, setTitle } from '../lib/format';
import { minShippingFee, useStore } from '../lib/store';

export default function CartPage() {
  const cart = useCart();
  const { zones } = useStore();
  const [checking, setChecking] = useState(true);
  const ids = [...new Set(cart.lines.map((l) => l.productId))].sort().join(',');

  useEffect(() => setTitle('السلة'), []);

  // Refresh prices and stock so the customer never checks out with stale numbers.
  useEffect(() => {
    if (!ids) {
      setChecking(false);
      return;
    }
    let alive = true;
    fetchProductsByIds(ids.split(','))
      .then((products) => alive && cart.sync(products))
      .catch(() => {})
      .finally(() => alive && setChecking(false));
    return () => {
      alive = false;
    };
  }, [ids]); // cart.sync is stable; re-run only when the set of products changes

  if (cart.lines.length === 0) {
    return (
      <div className="container page">
        <h1 className="page-title">السلة</h1>
        <EmptyState
          icon="bag"
          title="السلة فاضية"
          text="لما تضيف منتجات هتلاقيها هنا."
          action={
            <Link to="/" className="btn btn-dark">
              ابدأ التسوق
            </Link>
          }
        />
      </div>
    );
  }

  const unavailable = cart.lines.filter((l) => l.maxQty === 0);
  const minFee = minShippingFee(zones);

  return (
    <div className="container page">
      <h1 className="page-title">السلة</h1>
      <div className="cart-layout">
        <ul className="cart-list" aria-label="المنتجات في السلة">
          {cart.lines.map((l) => {
            const gone = l.maxQty === 0;
            return (
              <li key={l.key} className={gone ? 'cart-line is-gone' : 'cart-line'}>
                <Link to={`/p/${l.productId}`} className="cart-thumb" tabIndex={-1} aria-hidden="true">
                  <ProductImage src={l.image} alt="" category={l.category} />
                </Link>
                <div className="cart-line-info">
                  <Link to={`/p/${l.productId}`} className="cart-line-name">
                    {l.name}
                  </Link>
                  {l.option && (
                    <span className="cart-line-option">
                      {l.optionLabel || 'الاختيار'}: {l.option}
                    </span>
                  )}
                  <span className="cart-line-price">{money(l.price)}</span>
                  {gone && (
                    <span className="field-error" role="alert">
                      المنتج ده مبقاش متاح. احذفه علشان تكمل الطلب.
                    </span>
                  )}
                </div>
                <div className="cart-line-actions">
                  {!gone && (
                    <QuantityStepper
                      small
                      value={l.quantity}
                      max={l.maxQty}
                      onChange={(n) => cart.setQuantity(l.key, n)}
                      label={`كمية ${l.name}`}
                    />
                  )}
                  <strong className="cart-line-total">{money(l.price * l.quantity)}</strong>
                  <button type="button" className="icon-btn danger" onClick={() => cart.remove(l.key)} aria-label={`احذف ${l.name}`}>
                    <Icon name="trash" size={20} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        <aside className="summary card" aria-label="ملخص السلة">
          <h2 className="summary-title">ملخص الطلب</h2>
          <div className="summary-row">
            <span>إجمالي المنتجات</span>
            <strong>{money(cart.subtotal)}</strong>
          </div>
          <div className="summary-row muted">
            <span>الشحن</span>
            <span>{minFee != null ? `من ${money(minFee)} حسب المحافظة` : 'حسب المحافظة'}</span>
          </div>
          <p className="note">هتختار المحافظة في الخطوة الجاية، وهيظهر لك الإجمالي النهائي قبل التأكيد.</p>
          {unavailable.length > 0 ? (
            <button type="button" className="btn btn-dark btn-block btn-lg" disabled>
              احذف المنتجات غير المتاحة الأول
            </button>
          ) : (
            <Link to="/checkout" className={checking ? 'btn btn-dark btn-block btn-lg is-busy' : 'btn btn-dark btn-block btn-lg'}>
              متابعة الطلب
            </Link>
          )}
          <Link to="/" className="btn btn-outline btn-block">
            متابعة التسوق
          </Link>
        </aside>
      </div>
    </div>
  );
}
