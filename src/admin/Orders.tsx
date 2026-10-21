import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Icon } from '../components/Icon';
import { EmptyState, ErrorState, Spinner } from '../components/ui';
import { dateTime, money, setTitle, toLatinDigits } from '../lib/format';
import { supabase } from '../lib/supabase';
import { ORDER_STATUSES, type Order, type OrderStatus } from '../lib/types';
import { AdminPageHead, errorText, useToast } from './ui';

const PAGE = 50;

export function StatusSelect({
  value,
  onChange,
  label,
  disabled,
}: {
  value: OrderStatus;
  onChange: (s: OrderStatus) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <select className={`status-select pill-${value}`} value={value} onChange={(e) => onChange(e.target.value as OrderStatus)} aria-label={label} disabled={disabled}>
      {ORDER_STATUSES.map((s) => (
        <option key={s.id} value={s.id}>
          {s.label}
        </option>
      ))}
    </select>
  );
}

export default function Orders() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? 'all';
  const [q, setQ] = useState(params.get('q') ?? '');
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const term = params.get('q') ?? '';

  // Debounce the search box into the URL.
  useEffect(() => {
    const t = setTimeout(() => {
      const next = new URLSearchParams(params);
      if (q.trim()) next.set('q', q.trim());
      else next.delete('q');
      if (next.toString() !== params.toString()) setParams(next, { replace: true });
    }, 350);
    return () => clearTimeout(t);
  }, [q, params, setParams]);

  const query = useCallback(
    (from: number) => {
      let req = supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false })
        .range(from, from + PAGE - 1);
      if (status !== 'all') req = req.eq('status', status);
      const s = toLatinDigits(term).replace(/[,()%*\\"]/g, ' ').trim();
      if (s) req = req.or(`order_number.ilike."*${s}*",phone.ilike."*${s}*",customer_name.ilike."*${s}*"`);
      return req;
    },
    [status, term],
  );

  const load = useCallback(() => {
    setError(false);
    setOrders(null);
    query(0).then(({ data, error }) => {
      if (error) return setError(true);
      setOrders(data as Order[]);
      setHasMore((data?.length ?? 0) === PAGE);
    });
    supabase.rpc('admin_order_counts').then(({ data }) => data && setCounts(data as Record<string, number>));
  }, [query]);

  useEffect(() => {
    setTitle('الطلبات');
    load();
  }, [load]);

  const more = async () => {
    if (!orders) return;
    setLoadingMore(true);
    const { data, error } = await query(orders.length);
    setLoadingMore(false);
    if (error) return toast(errorText(error), 'error');
    setOrders([...orders, ...(data as Order[])]);
    setHasMore((data?.length ?? 0) === PAGE);
  };

  const changeStatus = async (o: Order, next: OrderStatus) => {
    setOrders((list) => list?.map((x) => (x.id === o.id ? { ...x, status: next } : x)) ?? null);
    const { error } = await supabase.from('orders').update({ status: next }).eq('id', o.id);
    if (error) {
      setOrders((list) => list?.map((x) => (x.id === o.id ? o : x)) ?? null);
      toast(errorText(error), 'error');
      return;
    }
    toast(`الطلب ${o.order_number}: ${ORDER_STATUSES.find((s) => s.id === next)?.label}`);
    supabase.rpc('admin_order_counts').then(({ data }) => data && setCounts(data as Record<string, number>));
  };

  const total = Object.values(counts).reduce((n, c) => n + Number(c), 0);
  const setStatus = (s: string) => {
    const next = new URLSearchParams(params);
    if (s === 'all') next.delete('status');
    else next.set('status', s);
    setParams(next, { replace: true });
  };

  return (
    <>
      <AdminPageHead title="الطلبات" />

      <div className="tabs" role="tablist" aria-label="حالة الطلب">
        <button type="button" role="tab" aria-selected={status === 'all'} className={status === 'all' ? 'tab active' : 'tab'} onClick={() => setStatus('all')}>
          الكل <span className="tab-count">{total}</span>
        </button>
        {ORDER_STATUSES.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={status === s.id}
            className={status === s.id ? 'tab active' : 'tab'}
            onClick={() => setStatus(s.id)}
          >
            {s.label} <span className="tab-count">{counts[s.id] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="toolbar card">
        <label className="toolbar-search">
          <Icon name="search" size={18} />
          <input
            type="search"
            placeholder="ابحث برقم الطلب أو الموبايل أو اسم العميل"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="ابحث برقم الطلب أو الموبايل أو اسم العميل"
          />
        </label>
      </div>

      {error ? (
        <ErrorState onRetry={load} />
      ) : orders === null ? (
        <Spinner />
      ) : orders.length === 0 ? (
        <EmptyState icon="orders" title={term || status !== 'all' ? 'مفيش طلبات بالبحث ده' : 'لسه مفيش طلبات'} />
      ) : (
        <>
          <div className="table-wrap card">
            <table className="data-table order-table">
              <thead>
                <tr>
                  <th scope="col">رقم الطلب</th>
                  <th scope="col">التاريخ</th>
                  <th scope="col">العميل</th>
                  <th scope="col">المحافظة</th>
                  <th scope="col">الإجمالي</th>
                  <th scope="col">الحالة</th>
                  <th scope="col">
                    <span className="sr-only">عرض</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className={o.status === 'new' ? 'is-new' : undefined}>
                    <td data-label="رقم الطلب">
                      <Link to={`/admin/orders/${o.id}`} className="strong-link" dir="ltr">
                        {o.order_number}
                      </Link>
                    </td>
                    <td data-label="التاريخ">{dateTime(o.created_at)}</td>
                    <td data-label="العميل">
                      {o.customer_name}
                      <small className="muted-block" dir="ltr">
                        {o.phone}
                      </small>
                    </td>
                    <td data-label="المحافظة">{o.governorate}</td>
                    <td data-label="الإجمالي">{money(o.total)}</td>
                    <td data-label="الحالة">
                      <StatusSelect value={o.status} onChange={(s) => changeStatus(o, s)} label={`حالة الطلب ${o.order_number}`} />
                    </td>
                    <td className="row-actions">
                      <Link to={`/admin/orders/${o.id}`} className="btn btn-outline btn-sm">
                        التفاصيل
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {hasMore && (
            <div className="center load-more">
              <button type="button" className="btn btn-outline" onClick={more} disabled={loadingMore}>
                {loadingMore && <span className="spinner sm" aria-hidden="true" />}
                عرض المزيد
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}
