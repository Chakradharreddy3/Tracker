import { formatPaiseToInr } from '../../domain/currency.js';
import { Button } from '../common/Button.jsx';

export function BudgetCard({ budget, onEdit, onDelete }) {
  const pct = budget.utilizationPercent ?? 0;
  const clampedPct = Math.min(100, Math.max(0, pct));

  let fillClass = '';
  let statusBadge = null;

  if (pct >= 100) {
    fillClass = 'is-100';
    statusBadge = <span className="badge badge-danger">100%+ Limit Reached</span>;
  } else if (pct >= 80) {
    fillClass = 'is-80';
    statusBadge = <span className="badge badge-warning">80%+ Warning</span>;
  } else if (pct >= 50) {
    fillClass = 'is-50';
    statusBadge = <span className="badge badge-neutral">50%+ Used</span>;
  }

  const isOver = budget.remainingPaise < 0;

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <h3 style={{ fontSize: 16 }}>{budget.categoryName}</h3>
          {statusBadge}
        </div>
        <div className="row-actions">
          <Button variant="secondary" size="sm" onClick={() => onEdit(budget)}>
            Edit
          </Button>
          <Button variant="danger" size="sm" onClick={() => onDelete(budget)}>
            Remove
          </Button>
        </div>
      </div>

      <div
        className="progress-track"
        role="progressbar"
        aria-label={`${budget.categoryName} utilization`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
      >
        <div className={`progress-fill ${fillClass}`.trim()} style={{ width: `${clampedPct}%` }} />
      </div>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          gap: 10,
          fontSize: 13,
        }}
      >
        <span className="tabular-nums">
          <strong>Spent:</strong> {formatPaiseToInr(budget.spentPaise)} /{' '}
          {formatPaiseToInr(budget.limitPaise)} ({pct.toFixed(1)}%)
        </span>
        <span className={`tabular-nums ${isOver ? 'text-danger' : 'text-income'}`} style={{ fontWeight: 600 }}>
          {isOver
            ? `${formatPaiseToInr(Math.abs(budget.remainingPaise))} over budget`
            : `${formatPaiseToInr(budget.remainingPaise)} remaining`}
        </span>
      </div>
    </div>
  );
}
