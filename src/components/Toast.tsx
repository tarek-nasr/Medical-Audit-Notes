import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

type ToastType = 'info' | 'success' | 'alert';

interface ToastItem {
  id: number;
  title: string;
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  toast: (title: string, message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within a ToastProvider');
  return ctx.toast;
}

const ICONS: Record<ToastType, string> = { success: '✅', alert: '⚠️', info: 'ℹ️' };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const remove = useCallback((id: number) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (title: string, message: string, type: ToastType = 'info') => {
      const id = nextId.current++;
      setItems((prev) => [...prev, { id, title, message, type }]);
      setTimeout(() => remove(id), 4500);
    },
    [remove],
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="toast-rack">
        {items.map((t) => (
          <div key={t.id} className={`toast${t.type === 'success' ? ' toast-success' : t.type === 'alert' ? ' toast-alert' : ''}`}>
            <span>{ICONS[t.type]}</span>
            <div style={{ flex: 1 }}>
              <div className="toast-title">{t.title}</div>
              <div className="toast-msg">{t.message}</div>
            </div>
            <button className="toast-close" onClick={() => remove(t.id)}>×</button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
