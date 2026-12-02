import { useApp } from '../../context/contexts.js';
import { Button } from './Button.jsx';

export function ToastHost() {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="toast-host" aria-live="polite" aria-label="Notifications">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast-item is-${toast.variant}`} role="status">
          <div>
            {toast.title && <strong style={{ display: 'block' }}>{toast.title}</strong>}
            {toast.message && (
              <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                {toast.message}
              </span>
            )}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
          >
            ✕
          </Button>
        </div>
      ))}
    </div>
  );
}
