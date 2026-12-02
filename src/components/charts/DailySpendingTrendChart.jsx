import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatPaiseToInr } from '../../domain/currency.js';
import { formatIsoToDisplay } from '../../domain/dates.js';
import { EmptyState } from '../common/EmptyState.jsx';

export function DailySpendingTrendChart({ items }) {
  const hasSpending = (items ?? []).some((d) => d.expensePaise > 0);
  if (!hasSpending) {
    return (
      <EmptyState
        title="No spending in selected range"
        description="Expense transactions within this date range will plot daily spending trends here."
      />
    );
  }

  const chartData = items.map((d) => ({
    date: d.date,
    displayDate: formatIsoToDisplay(d.date),
    shortDate: formatIsoToDisplay(d.date).slice(0, 5),
    expenseRupees: d.expensePaise / 100,
    expensePaise: d.expensePaise,
  }));

  return (
    <div className="chart-box">
      <ResponsiveContainer width="100%" height={275}>
        <AreaChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
          <XAxis dataKey="shortDate" stroke="var(--chart-axis)" fontSize={12} minTickGap={18} />
          <YAxis stroke="var(--chart-axis)" fontSize={12} width={58} tickFormatter={(v) => `₹${v}`} />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-strong)',
              borderRadius: 8,
              color: 'var(--text-primary)',
            }}
            labelFormatter={(_label, payload) =>
              payload?.[0]?.payload?.displayDate ?? ''
            }
            formatter={(_val, _name, item) => [
              formatPaiseToInr(item.payload.expensePaise),
              'Spent',
            ]}
          />
          <Area
            type="monotone"
            dataKey="expenseRupees"
            stroke="var(--chart-expense)"
            fill="var(--expense-soft)"
            strokeWidth={2}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
