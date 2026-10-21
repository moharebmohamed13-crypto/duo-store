import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import { ErrorState, ProductImage, Spinner } from '../components/ui';
import { dateTime, money, setTitle } from '../lib/format';
import { supabase } from '../lib/supabase';
import { CATEGORIES, categoryName, type Category } from '../lib/types';
import { AdminPageHead, StatusPill } from './ui';

interface DashboardData {
  available_products: number;
  total_products: number;
  total_sales: number;
  total_orders: number;
  customers: number;
  status_counts: Record<string, number>;
  sales_7d: { day: string; total: number }[];
  top_products: { product_id: string | null; name: string; qty: number; price: number | null; category: Category | null; image: string | null }[];
  stock_by_category: { category: Category; in_stock: number; total: number }[];
  recent_orders: { id: string; order_number: string; customer_name: string; total: number; status: string; created_at: string }[];
}

const BAR = '#a8782a';

function niceMax(v: number) {
  if (v <= 0) return 1000;
  const pow = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * pow >= v) return m * pow;
  return 10 * pow;
}

const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 })}k` : String(n));

function SalesChart({ data }: { data: { day: string; total: number }[] }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(560);
  const [active, setActive] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(260, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const height = 220;
  const pad = { top: 14, right: 8, bottom: 30, left: 44 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const max = niceMax(Math.max(...data.map((d) => d.total), 0));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const col = plotW / data.length;
  const barW = Math.min(36, col * 0.55);
  const y = (v: number) => pad.top + plotH - (v / max) * plotH;
  const label = (iso: string, long = false) =>
    new Date(iso + 'T12:00:00').toLocaleDateString('ar-EG', {
      weekday: long ? 'long' : undefined,
      day: 'numeric',
      month: long ? 'long' : 'short',
      numberingSystem: 'latn',
    });

  return (
    <div className="chart" ref={wrapRef} dir="ltr">
      <svg width={width} height={height} role="img" aria-label="المبيعات اليومية خلال آخر 7 أيام">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="#e8e1d5" strokeWidth={1} />
            <text x={pad.left - 8} y={y(t) + 4} textAnchor="end" className="chart-axis">
              {compact(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = pad.left + col * i + col / 2;
          const h = Math.max(0, pad.top + plotH - y(d.total));
          const x = cx - barW / 2;
          const top = pad.top + plotH - h;
          const r = Math.min(4, h, barW / 2);
          return (
            <g key={d.day}>
              {h > 0 && (
                <path
                  d={`M${x},${pad.top + plotH} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${pad.top + plotH} Z`}
                  fill={active === i ? '#22211f' : BAR}
                />
              )}
              <text x={cx} y={height - 9} textAnchor="middle" className="chart-axis">
                {label(d.day)}
              </text>
              <rect
                x={pad.left + col * i}
                y={pad.top}
                width={col}
                height={plotH}
                fill="transparent"
                tabIndex={0}
                aria-label={`${label(d.day, true)}: ${money(d.total)}`}
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              />
            </g>
          );
        })}
        <line x1={pad.left} x2={width - pad.right} y1={pad.top + plotH} y2={pad.top + plotH} stroke="#cbc0ad" />
      </svg>
      {active != null && (
        <div
          className="chart-tip"
          style={{
            left: Math.min(Math.max(pad.left + col * active + col / 2, 70), width - 70),
            top: Math.max(0, y(data[active].total) - 52),
          }}
          dir="rtl"
        >
          <span>{label(data[active].day, true)}</span>
          <strong>{money(data[active].total)}</strong>
        </div>
      )}
      <table className="sr-only">
        <caption>المبيعات اليومية</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.day}>
              <th scope="row">{label(d.day, true)}</th>
              <td>{money(d.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Stat({ icon, label, value, sub }: { icon: IconName; label: string; value: string; sub?: string }) {
  return (
    <div className="stat card">
      <span className="stat-icon">
        <Icon name={icon} size={22} />
      </span>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {sub && <span className="stat-sub">{sub}</span>}
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(() => {
    setError(false);
    supabase.rpc('admin_dashboard').then(({ data, error }) => {
      if (error) setError(true);
      else setData(data as DashboardData);
    });
  }, []);

  useEffect(() => {
    setTitle('لوحة الإدارة');
    load();
  }, [load]);

  if (error) return <ErrorState onRetry={load} />;
  if (!data) return <Spinner />;

  const weekTotal = data.sales_7d.reduce((n, d) => n + Number(d.total), 0);
  const newCount = data.status_counts.new ?? 0;
  const stock = CATEGORIES.map((c) => data.stock_by_category.find((s) => s.category === c.id) ?? { category: c.id, in_stock: 0, total: 0 });

  return (
    <>
      <AdminPageHead
        title="الرئيسية"
        actions={
          <Link to="/admin/products/new" className="btn btn-dark">
            <Icon name="plus" size={18} /> إضافة منتج
          </Link>
        }
      />

      <div className="stat-grid">
        <Stat icon="box" label="المنتجات المتاحة" value={String(data.available_products)} sub={`من ${data.total_products} منتج`} />
        <Stat icon="cash" label="إجمالي المبيعات" value={money(data.total_sales)} sub="من غير الطلبات الملغية" />
        <Stat icon="orders" label="إجمالي الطلبات" value={String(data.total_orders)} sub={newCount ? `${newCount} طلب جديد` : 'مفيش طلبات جديدة'} />
        <Stat icon="users" label="العملاء" value={String(data.customers)} sub="بعدد أرقام الموبايل" />
      </div>

      <div className="dash-grid">
        <section className="card dash-card chart-card" aria-labelledby="sales-title">
          <div className="dash-card-head">
            <h2 id="sales-title">المبيعات خلال آخر 7 أيام</h2>
            <span className="note">الإجمالي: {money(weekTotal)}</span>
          </div>
          <SalesChart data={data.sales_7d.map((d) => ({ day: d.day, total: Number(d.total) }))} />
          {weekTotal === 0 && <p className="note center">مفيش مبيعات في آخر 7 أيام لسه.</p>}
        </section>

        <section className="card dash-card" aria-labelledby="recent-title">
          <div className="dash-card-head">
            <h2 id="recent-title">أحدث الطلبات</h2>
            <Link to="/admin/orders" className="link">
              عرض الكل
            </Link>
          </div>
          {data.recent_orders.length === 0 ? (
            <p className="note">لسه مفيش طلبات.</p>
          ) : (
            <ul className="recent-list">
              {data.recent_orders.map((o) => (
                <li key={o.id}>
                  <Link to={`/admin/orders/${o.id}`}>
                    <span className="recent-main">
                      <strong dir="ltr">{o.order_number}</strong>
                      <small>
                        {o.customer_name} · {dateTime(o.created_at)}
                      </small>
                    </span>
                    <span className="recent-side">
                      <span>{money(o.total)}</span>
                      <StatusPill status={o.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card dash-card" aria-labelledby="top-title">
          <div className="dash-card-head">
            <h2 id="top-title">أكثر المنتجات مبيعًا</h2>
          </div>
          {data.top_products.length === 0 ? (
            <p className="note">هتظهر هنا بعد أول طلبات.</p>
          ) : (
            <ol className="top-list">
              {data.top_products.map((p, i) => (
                <li key={p.product_id ?? i}>
                  <span className="top-rank">{i + 1}</span>
                  <span className="top-thumb">
                    <ProductImage src={p.image} alt="" category={p.category ?? 'perfumes'} />
                  </span>
                  <span className="top-name">
                    {p.product_id ? <Link to={`/admin/products/${p.product_id}`}>{p.name}</Link> : p.name}
                    <small>{p.category ? categoryName(p.category) : 'منتج محذوف'}</small>
                  </span>
                  <span className="top-qty">{p.qty} قطعة</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="card dash-card" aria-labelledby="stock-title">
          <div className="dash-card-head">
            <h2 id="stock-title">حالة المخزون</h2>
            <Link to="/admin/products" className="link">
              المنتجات
            </Link>
          </div>
          <ul className="meter-list">
            {stock.map((s) => (
              <li key={s.category}>
                <span className="meter-label">{categoryName(s.category)}</span>
                <span className="meter" role="meter" aria-valuemin={0} aria-valuemax={s.total} aria-valuenow={s.in_stock} aria-label={`${categoryName(s.category)}: ${s.in_stock} متاح من ${s.total}`}>
                  <span style={{ width: s.total ? `${(s.in_stock / s.total) * 100}%` : 0 }} />
                </span>
                <span className="meter-value">
                  {s.in_stock} / {s.total}
                </span>
              </li>
            ))}
          </ul>
          <p className="note">المتاح من إجمالي المنتجات في كل قسم.</p>
        </section>
      </div>
    </>
  );
}
