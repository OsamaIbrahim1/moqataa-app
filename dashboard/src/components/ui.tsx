'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Icon } from './icons';

/* ---------- toasts ---------- */
type ToastKind = 'ok' | 'err';
interface Toast { id: number; text: string; kind: ToastKind }
const ToastContext = createContext<(text: string, kind?: ToastKind) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((text: string, kind: ToastKind = 'ok') => {
    const id = Date.now() + Math.random();
    setItems((list) => [...list, { id, text, kind }]);
    setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), 3500);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 end-4 z-[60] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
        {items.map((t) => (
          <div key={t.id} role="status" className="animate-slide-up card pointer-events-auto flex items-center gap-3 p-3 text-sm">
            <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${t.kind === 'ok' ? 'bg-ok/15 text-ok' : 'bg-danger/15 text-danger'}`}>
              <Icon name={t.kind === 'ok' ? 'check' : 'alert'} className="h-4 w-4" />
            </span>
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/* ---------- loading / empty / error ---------- */
export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-16 text-mute">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-brand" />
      <span className="text-sm">{label}…</span>
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-line/70 ${className}`} />;
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="card flex items-center justify-between gap-4 border-danger/40 bg-danger/5 p-4 text-sm text-danger">
      <span className="flex items-center gap-2"><Icon name="alert" className="h-4 w-4 shrink-0" />{message}</span>
      {onRetry && <button className="btn-ghost" onClick={onRetry}>Retry</button>}
    </div>
  );
}

export function Empty({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="py-16 text-center">
      <span className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-line/60 text-mute"><Icon name="search" /></span>
      <p className="font-medium">{title}</p>
      {hint && <p className="mt-1 text-sm text-mute">{hint}</p>}
    </div>
  );
}

/* ---------- dialogs ---------- */
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="animate-fade-in fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`animate-slide-up card max-h-[92vh] w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} overflow-y-auto rounded-b-none p-6 sm:rounded-b-2xl`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" className="btn-icon" aria-label="Close" onClick={onClose}><Icon name="x" className="h-4 w-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Confirm({ title, text, busy, onYes, onNo }: { title: string; text: string; busy?: boolean; onYes: () => void; onNo: () => void }) {
  return (
    <Modal title={title} onClose={onNo}>
      <div className="mb-5 flex gap-3 rounded-xl bg-danger/10 p-3 text-sm text-danger">
        <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
        <p>{text}</p>
      </div>
      <div className="flex justify-end gap-2">
        <button className="btn-ghost" onClick={onNo}>Cancel</button>
        <button className="btn-danger" disabled={busy} onClick={onYes}>{busy ? 'Deleting…' : 'Delete'}</button>
      </div>
    </Modal>
  );
}

/* ---------- navigation helpers ---------- */
export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null;
  const start = Math.max(1, Math.min(page - 2, pages - 4));
  const nums = Array.from({ length: Math.min(5, pages) }, (_, i) => start + i);
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-2 border-t border-line p-3">
      <span className="hidden text-xs text-mute sm:block">Page {page} of {pages}</span>
      <div className="flex items-center gap-1">
        <button className="btn-ghost px-3 py-1.5" disabled={page <= 1} onClick={() => onPage(page - 1)}>Prev</button>
        {nums.map((n) => (
          <button key={n} aria-current={n === page ? 'page' : undefined} className={`${n === page ? 'btn-primary' : 'btn-ghost'} h-9 w-9 px-0`} onClick={() => onPage(n)}>{n}</button>
        ))}
        <button className="btn-ghost px-3 py-1.5" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </nav>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-mute">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Badge({ tone, children }: { tone: 'danger' | 'ok' | 'mute'; children: React.ReactNode }) {
  const cls = tone === 'danger' ? 'bg-danger/10 text-danger' : tone === 'ok' ? 'bg-ok/10 text-ok' : 'bg-line text-mute';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}

export function Avatar({ name, src, className = 'h-9 w-9' }: { name: string; src?: string; className?: string }) {
  const [broken, setBroken] = useState(false);
  if (src && !broken) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" onError={() => setBroken(true)} className={`${className} shrink-0 rounded-xl bg-line object-cover`} />;
  }
  return (
    <span dir="auto" className={`${className} grid shrink-0 place-items-center rounded-xl bg-brand/10 text-sm font-semibold text-brand`}>
      {(name || '?').trim().charAt(0).toUpperCase()}
    </span>
  );
}
