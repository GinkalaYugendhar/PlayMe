import { useEffect, useId, useRef, useState, type CSSProperties, type ChangeEventHandler, type FocusEventHandler, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ApiError } from '../api/http';
import Icon, { type IconName } from './Icon';

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return <span className="spinner" role="status" aria-label={label} />;
}

export function PageSpinner() {
  return <div className="page-center"><Spinner /></div>;
}

export function Skeleton({ className = '', style }: { className?: string; style?: CSSProperties }) {
  return <div className={`skeleton ${className}`} style={style} aria-hidden="true" />;
}

export function SkeletonRail({ count = 6 }: { count?: number }) {
  return (
    <div className="rail" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card-skeleton">
          <Skeleton className="skeleton-cover" />
          <Skeleton style={{ height: 12, width: '80%' }} />
          <Skeleton style={{ height: 10, width: '55%' }} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonRows({ count = 6 }: { count?: number }) {
  return (
    <div aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="row-skeleton">
          <Skeleton style={{ width: 44, height: 44, borderRadius: 8 }} />
          <div style={{ flex: 1 }}>
            <Skeleton style={{ height: 12, width: '45%', marginBottom: 8 }} />
            <Skeleton style={{ height: 10, width: '25%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

interface EmptyStateProps {
  icon?: IconName;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ icon = 'music', title, children, action }: EmptyStateProps) {
  return (
    <div className="empty">
      <div className="empty-icon"><Icon name={icon} size={30} /></div>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

interface ErrorStateProps {
  error?: unknown;
  onRetry?: () => void;
  message?: string;
}

export function ErrorState({ error, onRetry, message = 'We could not load this.' }: ErrorStateProps) {
  return (
    <div className="empty">
      <div className="empty-icon empty-icon-error"><Icon name="alert" size={30} /></div>
      <h3>{message}</h3>
      {error instanceof ApiError && error.status === 404 ? <p>It may have been removed.</p> : <p>Check your connection and try again.</p>}
      {onRetry && <button type="button" className="btn btn-secondary" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function Alert({ kind = 'error', children }: { kind?: 'error' | 'success' | 'info'; children?: ReactNode }) {
  if (!children) return null;
  return <div className={`alert alert-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{children}</div>;
}

const openModals: object[] = [];

/** Accessible modal: Esc and backdrop close it, focus moves inside, body scroll is locked. */
interface ModalProps {
  title: string;
  onClose: () => void;
  children?: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}

export function Modal({ title, onClose, children, footer, wide = false }: ModalProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const token = {};
    openModals.push(token);
    // Only the top-most modal reacts to Escape (matters when a form opens a nested dialog).
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && openModals[openModals.length - 1] === token) onClose(); };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const first = panelRef.current?.querySelector<HTMLElement>('input, select, textarea, button:not(.modal-close)');
    (first || panelRef.current)?.focus();
    return () => {
      openModals.splice(openModals.indexOf(token), 1);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previouslyFocused?.focus?.();
    };
  }, [onClose]);

  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={panelRef} className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className="modal-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="icon-btn modal-close" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

interface ConfirmDialogProps {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({ title, message, confirmLabel = 'Delete', danger = true, busy = false, onConfirm, onClose }: ConfirmDialogProps) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>
            {busy ? 'Working...' : confirmLabel}
          </button>
        </>
      )}
    >
      <p className="muted">{message}</p>
    </Modal>
  );
}

/** Label + control + hint/error, wired for accessibility. */
interface FieldProps {
  label?: ReactNode;
  error?: string | null;
  hint?: ReactNode;
  children?: ReactNode;
  htmlFor?: string;
}

export function Field({ label, error, hint, children, htmlFor }: FieldProps) {
  return (
    <div className={`field ${error ? 'field-invalid' : ''}`}>
      {label && <label htmlFor={htmlFor}>{label}</label>}
      {children}
      {error ? <p className="field-error" role="alert">{error}</p> : hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}

interface PasswordInputProps {
  id?: string;
  value: string;
  onChange: ChangeEventHandler<HTMLInputElement>;
  onBlur?: FocusEventHandler<HTMLInputElement>;
  autoComplete?: string;
  placeholder?: string;
  invalid?: boolean;
}

export function PasswordInput({ id, value, onChange, autoComplete, placeholder, onBlur, invalid = false }: PasswordInputProps) {
  const [shown, setShown] = useState(false);
  return (
    <div className="input-wrap">
      <input
        id={id}
        className="input input-with-affix"
        type={shown ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        autoComplete={autoComplete}
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
      />
      <button type="button" className="input-affix" onClick={() => setShown((v) => !v)} aria-label={shown ? 'Hide password' : 'Show password'}>
        <Icon name={shown ? 'eye-off' : 'eye'} size={18} />
      </button>
    </div>
  );
}
