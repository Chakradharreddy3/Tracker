import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatPaiseToInr } from '../../domain/currency.js';
import { SHORT_MONTH_NAMES } from '../../domain/dates.js';
import { EmptyState } from '../common/EmptyState.jsx';

function formatAxisInr(valueRupees) {
  if (valueRupees === 0) return '₹0';
  if (valueRupees >= 100000) return `₹${(valueRupees / 100000).toFixed(1)}L`;
  if (valueRupees >= 1000) return `₹${(valueRupees / 1000).toFixed(0)}k`;
  return `₹${valueRupees}`;
}

export function IncomeExpenseBarChart({ series, labelMode = 'monthNumber' }) {
  const hasAnyValue = (series ?? []).some(
    (item) => item.incomePaise > 0 || item.expensePaise > 0
  );

  if (!hasAnyValue) {
    return (
      <EmptyState
        title="No monthly trend data yet"
        description="Add income or expense transactions to compare monthly cashflow."
      />
    );
  }

  const chartData = series.map((item) => {
    let label = item.periodMonth;
    if (labelMode === 'monthNumber') {
      label = SHORT_MONTH_NAMES[(item.monthNumber ?? 1) - 1];
    }
    return {
      label,
      incomeRupees: item.incomePaise / 100,
      expenseRupees: item.expensePaise / 100,
      incomePaise: item.incomePaise,
      expensePaise: item.expensePaise,
    };
  });

  return (
    <div className="chart-box">
      <ResponsiveContainer width="100%" height={275}>
        <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
          <XAxis dataKey="label" stroke="var(--chart-axis)" fontSize={12} />
          <YAxis
            stroke="var(--chart-axis)"
            fontSize={12}
            tickFormatter={formatAxisInr}
            width={58}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-strong)',
              borderRadius: 8,
              color: 'var(--text-primary)',
            }}
            formatter={(val, name, entry) => {
              const paise =
                name === 'Income' ? entry.payload.incomePaise : entry.payload.expensePaise;
              return [formatPaiseToInr(paise), name];
            }}
          />
          <Legend />
          <Bar
            dataKey="incomeRupees"
            name="Income"
            fill="var(--chart-income)"
            radius={[4, 4, 0, 0]}
          />
          <Bar
            dataKey="expenseRupees"
            name="Expenses"
            fill="var(--chart-expense)"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
