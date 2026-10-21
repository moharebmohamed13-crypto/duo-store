import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useCart } from '../lib/cart';
import { whatsappLink } from '../lib/format';
import { useStore } from '../lib/store';
import { isConfigured } from '../lib/supabase';
import { CATEGORIES } from '../lib/types';
import { LogoMark, Wordmark } from './Brand';
import { Icon } from './Icon';

function SearchForm({ className, autoFocus }: { className: string; autoFocus?: boolean }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [q, setQ] = useState(() => (location.pathname === '/search' ? new URLSearchParams(location.search).get('q') ?? '' : ''));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const term = q.trim();
    if (term) navigate(`/search?q=${encodeURIComponent(term)}`);
  };
  return (
    <form className={className} role="search" onSubmit={submit}>
      <Icon name="search" size={18} />
      <input
        type="search"
        placeholder="ابحث باسم المنتج…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label="ابحث باسم المنتج"
        autoFocus={autoFocus}
        enterKeyHint="search"
      />
    </form>
  );
}

export function Header() {
  const { count } = useCart();
  const { pathname } = useLocation();
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => setSearchOpen(false), [pathname]);

  return (
    <header className="site-header">
      <div className="container header-bar">
        <Link to="/" className="brand-link" aria-label="الصفحة الرئيسية">
          <Wordmark />
        </Link>
        <SearchForm className="header-search" />
        <div className="header-actions">
          <button
            type="button"
            className="icon-btn search-toggle"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label={searchOpen ? 'اقفل البحث' : 'بحث'}
            aria-expanded={searchOpen}
          >
            <Icon name={searchOpen ? 'close' : 'search'} size={22} />
          </button>
          <Link to="/cart" className="icon-btn cart-btn" aria-label={count ? `السلة: ${count} قطعة` : 'السلة فاضية'}>
            <Icon name="bag" size={22} />
            {count > 0 && <span className="cart-count">{count > 99 ? '99+' : count}</span>}
          </Link>
        </div>
      </div>
      {searchOpen && (
        <div className="container">
          <SearchForm className="header-search mobile" autoFocus />
        </div>
      )}
      <nav className="cat-nav" aria-label="الأقسام">
        <div className="container cat-nav-inner">
          <NavLink to="/" end>
            الرئيسية
          </NavLink>
          {CATEGORIES.map((c) => (
            <NavLink key={c.id} to={`/c/${c.id}`}>
              {c.name}
            </NavLink>
          ))}
        </div>
      </nav>
    </header>
  );
}

export function Footer() {
  const { settings } = useStore();
  const socials = [
    { url: settings.instagram_url, icon: 'instagram' as const, label: 'إنستجرام' },
    { url: settings.facebook_url, icon: 'facebook' as const, label: 'فيسبوك' },
    { url: settings.tiktok_url, icon: 'tiktok' as const, label: 'تيك توك' },
  ].filter((s) => s.url);

  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <LogoMark size={72} />
          {settings.hero_subtitle && <p>{settings.hero_subtitle}</p>}
          {socials.length > 0 && (
            <div className="socials">
              {socials.map((s) => (
                <a key={s.icon} href={s.url!} target="_blank" rel="noopener noreferrer" aria-label={s.label}>
                  <Icon name={s.icon} size={20} />
                </a>
              ))}
            </div>
          )}
        </div>
        <div>
          <h2 className="footer-title">الأقسام</h2>
          <ul className="footer-links">
            {CATEGORIES.map((c) => (
              <li key={c.id}>
                <Link to={`/c/${c.id}`}>{c.name}</Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="footer-title">معلومات</h2>
          <ul className="footer-links">
            <li><Link to="/about">من نحن</Link></li>
            <li><Link to="/shipping">الشحن والتوصيل</Link></li>
            <li><Link to="/returns">الاستبدال والاسترجاع</Link></li>
            <li><Link to="/privacy">سياسة الخصوصية</Link></li>
            <li><Link to="/contact">تواصل معنا</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="footer-title">كلّمنا</h2>
          <ul className="footer-links">
            {settings.whatsapp && (
              <li>
                <a href={whatsappLink(settings.whatsapp)} target="_blank" rel="noopener noreferrer">
                  <Icon name="whatsapp" size={18} /> <span dir="ltr">{settings.whatsapp}</span>
                </a>
              </li>
            )}
            {settings.phone && (
              <li>
                <a href={`tel:${settings.phone}`}>
                  <Icon name="phone" size={18} /> <span dir="ltr">{settings.phone}</span>
                </a>
              </li>
            )}
            {settings.email && (
              <li>
                <a href={`mailto:${settings.email}`}>
                  <Icon name="mail" size={18} /> <span dir="ltr">{settings.email}</span>
                </a>
              </li>
            )}
            {!settings.whatsapp && !settings.phone && !settings.email && (
              <li>
                <Link to="/contact">صفحة التواصل</Link>
              </li>
            )}
          </ul>
        </div>
      </div>
      <div className="container footer-bottom">
        © {new Date().getFullYear()} {settings.store_name}. كل الحقوق محفوظة.
      </div>
    </footer>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export function StoreLayout() {
  return (
    <>
      <ScrollToTop />
      <a href="#main" className="skip-link">
        انتقل للمحتوى
      </a>
      {!isConfigured && (
        <div className="config-banner" role="alert">
          الموقع لسه مش متوصل بقاعدة البيانات. حط بيانات Supabase في ملف ‎.env‎ (شوف ‎.env.example‎).
        </div>
      )}
      <Header />
      <main id="main" className="site-main">
        <Outlet />
      </main>
      <Footer />
    </>
  );
}
