import { format } from 'date-fns';
import type { TransactionItem } from '@/types';

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTransactionsCsv(
  transactions: TransactionItem[],
  filenamePrefix = 'planape-cashbook',
): void {
  const headers = [
    'Date',
    'Type',
    'Category',
    'Payment Tag',
    'Amount',
    'Amount (Paise)',
    'Note',
    'Recurring',
    'Recurrence Rule',
  ];

  const rows = transactions
    .slice()
    .sort((a, b) => b.transacted_at.localeCompare(a.transacted_at))
    .map((tx) => {
      const majorAmount = (tx.amount_paise / 100).toFixed(2);
      const dateStr = tx.transacted_at ? tx.transacted_at.slice(0, 10) : '';
      return [
        escapeCsvCell(dateStr),
        escapeCsvCell(tx.type),
        escapeCsvCell(tx.category),
        escapeCsvCell(tx.payment_tag.toUpperCase()),
        escapeCsvCell(majorAmount),
        escapeCsvCell(tx.amount_paise),
        escapeCsvCell(tx.note ?? ''),
        escapeCsvCell(tx.is_recurring ? 'Yes' : 'No'),
        escapeCsvCell(tx.recurrence_rule ?? ''),
      ].join(',');
    });

  // UTF-8 BOM ensures ₹ symbol and category text open cleanly in Excel & Google Sheets
  const csvContent = `\uFEFF${[headers.join(','), ...rows].join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}-${format(new Date(), 'yyyy-MM-dd')}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
