export function EmptyState({ title, description, action }) {
  return (
    <div className="empty-state">
      <strong style={{ color: 'var(--text-primary)' }}>{title}</strong>
      {description && <p style={{ maxWidth: 420 }}>{description}</p>}
      {action && <div style={{ marginTop: 6 }}>{action}</div>}
    </div>
  );
}
