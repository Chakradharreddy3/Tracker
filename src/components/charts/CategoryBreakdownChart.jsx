import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { formatPaiseToInr } from '../../domain/currency.js';
import { EmptyState } from '../common/EmptyState.jsx';

const PALETTE = [
  '#0f766e',
  '#e11d48',
  '#0284c7',
  '#d97706',
  '#7c3aed',
  '#059669',
  '#db2777',
  '#4f46e5',
  '#64748b',
];

export function CategoryBreakdownChart({
  items,
  emptyTitle = 'No category activity',
  emptyDescription = 'Transactions recorded for this period will appear broken down by category.',
}) {
  if (!items || items.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  const grandTotal = items.reduce((sum, item) => sum + item.totalPaise, 0);
  const chartData = items.map((item, idx) => ({
    ...item,
    valueRupees: item.totalPaise / 100,
    color: PALETTE[idx % PALETTE.length],
    sharePct: grandTotal > 0 ? ((item.totalPaise * 100) / grandTotal).toFixed(1) : '0.0',
  }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="chart-box" style={{ height: 220 }}>
        <ResponsiveContainer width="100%" height={210}>
          <PieChart>
            <Pie
              data={chartData}
              dataKey="valueRupees"
              nameKey="categoryName"
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={84}
              paddingAngle={2}
            >
              {chartData.map((entry) => (
                <Cell key={entry.categoryId} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
                borderRadius: 8,
                color: 'var(--text-primary)',
              }}
              formatter={(_val, _name, item) => [
                `${formatPaiseToInr(item.payload.totalPaise)} (${item.payload.sharePct}%)`,
                item.payload.categoryName,
              ]}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {chartData.map((item) => (
          <div
            key={item.categoryId}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              fontSize: 13,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 999,
                  backgroundColor: item.color,
                  flexShrink: 0,
                }}
              />
              <span>{item.categoryName}</span>
            </div>
            <span className="tabular-nums" style={{ fontWeight: 600 }}>
              {formatPaiseToInr(item.totalPaise)}{' '}
              <span className="text-muted" style={{ fontWeight: 400 }}>
                ({item.sharePct}%)
              </span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
