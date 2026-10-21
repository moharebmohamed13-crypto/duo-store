import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { CategoryArt } from './CategoryArt';
import { Icon, type IconName } from './Icon';
import type { Category } from '../lib/types';

export function ProductImage({
  src,
  alt,
  category,
  className,
  eager = false,
}: {
  src: string | null | undefined;
  alt: string;
  category: Category;
  className?: string;
  eager?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) return <CategoryArt category={category} className={className} />;
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

export function QuantityStepper({
  value,
  min = 1,
  max,
  onChange,
  label = 'الكمية',
  small = false,
}: {
  value: number;
  min?: number;
  max: number;
  onChange: (n: number) => void;
  label?: string;
  small?: boolean;
}) {
  return (
    <div className={small ? 'stepper sm' : 'stepper'} role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="زوّد الكمية">
        <Icon name="plus" size={16} />
      </button>
      <output aria-live="polite">{value}</output>
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="قلّل الكمية">
        <Icon name="minus" size={16} />
      </button>
    </div>
  );
}

export function Spinner({ label = 'جاري التحميل…' }: { label?: string }) {
  return (
    <div className="state" role="status">
      <span className="spinner" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function EmptyState({
  icon = 'box',
  title,
  text,
  action,
}: {
  icon?: IconName;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="state">
      <span className="state-icon">
        <Icon name={icon} size={28} />
      </span>
      <h2 className="state-title">{title}</h2>
      {text && <p className="state-text">{text}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ onRetry, text }: { onRetry?: () => void; text?: string }) {
  return (
    <EmptyState
      icon="alert"
      title="حصلت مشكلة في التحميل"
      text={text ?? 'اتأكد من الإنترنت وجرّب تاني.'}
      action={
        onRetry && (
          <button type="button" className="btn btn-outline" onClick={onRetry}>
            جرّب تاني
          </button>
        )
      }
    />
  );
}

export function SkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="product-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card skeleton-card">
          <div className="skeleton skeleton-img" />
          <div className="skeleton skeleton-line" />
          <div className="skeleton skeleton-line short" />
        </div>
      ))}
    </div>
  );
}

export function Breadcrumbs({ items }: { items: { to?: string; label: string }[] }) {
  return (
    <nav className="breadcrumbs" aria-label="مسار الصفحة">
      <ol>
        {items.map((item, i) => (
          <li key={i}>
            {item.to ? <Link to={item.to}>{item.label}</Link> : <span aria-current="page">{item.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
