import { useStore } from '../lib/store';

/** Circle logo. Uses the uploaded logo when the owner has set one, otherwise a vector copy of it. */
export function LogoMark({ size = 96 }: { size?: number }) {
  const { settings } = useStore();
  if (settings.logo_url) {
    return <img src={settings.logo_url} alt={settings.store_name} width={size} height={size} className="logo-img" />;
  }
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={settings.store_name} direction="ltr">
      <circle cx="100" cy="100" r="97" fill="#1B1A19" stroke="#5E5C59" strokeWidth="2" />
      <text x="100" y="112" textAnchor="middle" fontFamily="'Cormorant Garamond', Georgia, serif" fontSize="74" fontWeight="500" fill="#F6EBDD">
        Duo
      </text>
      <text x="100" y="146" textAnchor="middle" fontFamily="'IBM Plex Sans Arabic', system-ui, sans-serif" fontSize="14" letterSpacing="5" fill="#F6EBDD">
        STORE
      </text>
    </svg>
  );
}

/** Text lockup used in the header and admin sidebar. */
export function Wordmark({ compact = false }: { compact?: boolean }) {
  const { settings } = useStore();
  if (settings.logo_url) {
    return <img src={settings.logo_url} alt={settings.store_name} className={compact ? 'wordmark-img sm' : 'wordmark-img'} />;
  }
  return (
    <span className={compact ? 'wordmark sm' : 'wordmark'} dir="ltr" aria-label={settings.store_name}>
      <span className="wordmark-duo">Duo</span>
      <span className="wordmark-store">STORE</span>
    </span>
  );
}
