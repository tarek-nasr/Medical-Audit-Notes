import { useEffect, useRef } from 'react';

/** In-app replacement for window.confirm; rendered via the useConfirm() hook. */
export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'default';
}

export function ConfirmDialog({ title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', tone = 'default', onClose }: ConfirmOptions & { onClose: (ok: boolean) => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Focus Cancel so an accidental Enter doesn't trigger a destructive action.
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose(false);
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return (
    <div className="oa-cf-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(false); }}>
      <div className={`oa-cf ${tone}`} role="alertdialog" aria-modal="true" aria-labelledby="oa-cf-title" aria-describedby="oa-cf-msg">
        <div className="oa-cf-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        </div>
        <h3 id="oa-cf-title" className="oa-cf-title">{title}</h3>
        <p id="oa-cf-msg" className="oa-cf-msg">{message}</p>
        <div className="oa-cf-actions">
          <button ref={cancelRef} type="button" className="oa-cf-btn cancel" onClick={() => onClose(false)}>{cancelLabel}</button>
          <button type="button" className="oa-cf-btn confirm" onClick={() => onClose(true)}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
