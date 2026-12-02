import { describe, it, expect } from 'vitest';
import { serializeTransactionsToCsv } from '../../src/domain/csvExport.js';

describe('CSV export serializer', () => {
  it('formats headers, DD-MM-YYYY dates, ungrouped decimals, and escapes quotes/commas/formulas', () => {
    const csv = serializeTransactionsToCsv([
      {
        date: '2026-12-02',
        type: 'expense',
        categoryName: 'Food',
        description: 'Coffee, "special" blend',
        amountPaise: 25050,
        paymentMethod: 'UPI',
        notes: '=SUM(A1:A2)\nLine2',
      },
    ]);

    expect(csv.startsWith('\uFEFF')).toBe(true);
    const body = csv.slice(1);
    expect(body).toContain(
      'Date (DD-MM-YYYY),Type,Category,Description,Amount (INR),Payment Method,Notes'
    );
    expect(body).toContain(
      '02-12-2026,Expense,Food,"Coffee, ""special"" blend",250.50,UPI,"\'=SUM(A1:A2)\nLine2"'
    );
  });
});
