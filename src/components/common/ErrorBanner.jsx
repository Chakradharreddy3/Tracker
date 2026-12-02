import { Button } from './Button.jsx';

export function ErrorBanner({ message, onDismiss, variant = 'error' }) {
  if (!message) return null;
  return (
    <div className={`banner banner-${variant}`} role="alert">
      <span>{message}</span>
      {onDismiss && (
        <Button variant="ghost" size="sm" onClick={onDismiss} aria-label="Dismiss">
          ✕
        </Button>
      )}
    </div>
  );
}
