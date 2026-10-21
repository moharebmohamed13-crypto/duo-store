import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { statusLabel } from '../lib/types';

/* ───────── Toasts ───────── */
type Toast = { id: number; text: string; tone: 'ok' | 'error' };
const ToastContext = createContext<(text: string, tone?: Toast['tone']) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const show = useCallback((text: string, tone: Toast['tone'] = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'error' ? 6000 : 3500);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.tone}`}>
            <Icon name={t.tone === 'ok' ? 'check' : 'alert'} size={18} />
            {t.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

/* ───────── Confirm dialog ───────── */
export function ConfirmDialog({
  title,
  text,
  confirmLabel,
  danger,
  busy,
  onConfirm,
  onCancel,
}: {
  title: string;
  text?: string;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;
  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancelRef.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="modal-scrim" onClick={onCancel}>
      <div
        className="modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby={text ? 'confirm-text' : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="confirm-title" className="modal-title">
          {title}
        </h2>
        {text && (
          <p id="confirm-text" className="note">
            {text}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className={danger ? 'btn btn-danger' : 'btn btn-dark'} onClick={onConfirm} disabled={busy}>
            {busy ? <span className="spinner sm" aria-hidden="true" /> : null}
            {confirmLabel}
          </button>
          <button ref={cancelRef} type="button" className="btn btn-ghost" onClick={onCancel}>
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
}

/* ───────── Small pieces ───────── */
export function Switch({
  checked,
  onChange,
  label,
  hint,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <label className="switch">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} disabled={disabled} />
      <span className="switch-track" aria-hidden="true" />
      <span className="switch-text">
        {label}
        {hint && <small>{hint}</small>}
      </span>
    </label>
  );
}

export function StatusPill({ status }: { status: string }) {
  return <span className={`pill pill-${status}`}>{statusLabel(status)}</span>;
}

export function AdminPageHead({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="admin-head">
      <div>
        <h1 className="admin-title">{title}</h1>
        {sub && <p className="note">{sub}</p>}
      </div>
      {actions && <div className="admin-head-actions">{actions}</div>}
    </div>
  );
}

export function errorText(e: unknown) {
  const msg = (e as { message?: string })?.message ?? '';
  if (/fetch|network/i.test(msg)) return 'مفيش اتصال بالإنترنت. جرّب تاني.';
  if (/row-level security|permission|forbidden/i.test(msg)) return 'الحساب ده مالوش صلاحية للتعديل ده.';
  if (/compare_price_above_price/.test(msg)) return 'السعر قبل الخصم لازم يكون أكبر من السعر الحالي.';
  if (/duplicate key/.test(msg)) return 'في عنصر بنفس الاسم موجود قبل كده.';
  if (/bad_image/.test(msg)) return 'الملف ده مش صورة أو مش مدعوم. جرّب صورة JPG أو PNG.';
  if (/exceeded|too large|Payload/i.test(msg)) return 'الصورة كبيرة جدًا.';
  return 'حصلت مشكلة ومحفظناش التغيير. جرّب تاني.';
}
