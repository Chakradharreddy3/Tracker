export function LoadingState({ message = 'Loading local ledger…' }) {
  return (
    <div className="loading-state" role="status" aria-live="polite">
      <p>{message}</p>
    </div>
  );
}
