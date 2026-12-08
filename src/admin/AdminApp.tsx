import { useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, Route, Routes, useLocation } from 'react-router';
import { Wordmark } from '../components/Brand';
import { Icon, type IconName } from '../components/Icon';
import { supabase } from '../lib/supabase';
import '../styles/admin.css';
import { AdminAuthProvider, RequireAdmin, useAdminAuth } from './auth';
import Dashboard from './Dashboard';
import { Login, ResetPassword } from './Login';
import OrderDetail from './OrderDetail';
import Orders from './Orders';
import ProductForm from './ProductForm';
import Products from './Products';
import Settings from './Settings';
import { ToastProvider } from './ui';

const NAV: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/admin', label: 'الرئيسية', icon: 'home', end: true },
  { to: '/admin/products', label: 'المنتجات', icon: 'box' },
  { to: '/admin/orders', label: 'الطلبات', icon: 'orders' },
  { to: '/admin/settings', label: 'الإعدادات', icon: 'settings' },
];

function AdminLayout() {
  const auth = useAdminAuth();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [newOrders, setNewOrders] = useState(0);

  useEffect(() => setMenuOpen(false), [pathname]);

  // Badge for new orders; refreshed on navigation and every minute.
  useEffect(() => {
    let alive = true;
    const load = () =>
      supabase.rpc('admin_order_counts').then(({ data }) => {
        if (alive && data) setNewOrders(Number((data as Record<string, number>).new ?? 0));
      });
    load();
    const t = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [pathname]);

  const today = new Date().toLocaleDateString('ar-EG', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    numberingSystem: 'latn',
  });

  return (
    <div className="admin">
      <aside className={menuOpen ? 'admin-side open' : 'admin-side'} aria-label="قائمة لوحة الإدارة">
        <div className="admin-brand">
          <Wordmark compact />
          <button type="button" className="icon-btn admin-close" onClick={() => setMenuOpen(false)} aria-label="اقفل القائمة">
            <Icon name="close" size={22} />
          </button>
        </div>
        <nav className="admin-nav">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}>
              <Icon name={n.icon} size={20} />
              <span>{n.label}</span>
              {n.to === '/admin/orders' && newOrders > 0 && (
                <span className="nav-badge" aria-label={`${newOrders} طلب جديد`}>
                  {newOrders}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="admin-side-foot">
          <a href={import.meta.env.BASE_URL} target="_blank" rel="noopener noreferrer">
            <Icon name="external" size={18} /> عرض المتجر
          </a>
          <button type="button" onClick={() => supabase.auth.signOut()}>
            <Icon name="logout" size={18} /> تسجيل الخروج
          </button>
        </div>
      </aside>
      {menuOpen && <div className="admin-scrim" onClick={() => setMenuOpen(false)} />}

      <div className="admin-main">
        <header className="admin-top">
          <button type="button" className="icon-btn admin-menu-btn" onClick={() => setMenuOpen(true)} aria-label="افتح القائمة">
            <Icon name="menu" size={22} />
          </button>
          <span className="admin-date">{today}</span>
          {auth.status === 'signed-in' && (
            <span className="admin-user" dir="ltr">
              {auth.session.user.email}
            </span>
          )}
        </header>
        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default function AdminApp() {
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  return (
    <AdminAuthProvider>
      <ToastProvider>
        <Routes>
          <Route path="login" element={<Login />} />
          <Route path="reset-password" element={<ResetPassword />} />
          <Route
            element={
              <RequireAdmin>
                <AdminLayout />
              </RequireAdmin>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="products" element={<Products />} />
            <Route path="products/new" element={<ProductForm />} />
            <Route path="products/:id" element={<ProductForm />} />
            <Route path="orders" element={<Orders />} />
            <Route path="orders/:id" element={<OrderDetail />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Route>
        </Routes>
      </ToastProvider>
    </AdminAuthProvider>
  );
}
