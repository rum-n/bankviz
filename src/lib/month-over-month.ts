export interface MonthOverMonth {
  current: string; // "YYYY-MM"
  previous: string;
  expenseChange: number | null; // percent
  incomeChange: number | null;
}

interface MonthTotals { month: string; income: number; expenses: number; }

// Accounts rarely have activity every day, so allow a small gap at either end of a month
const EDGE_DAYS = 3;

function percentChange(current: number, previous: number): number | null {
  return previous > 0 ? Math.round(((current - previous) / previous) * 1000) / 10 : null;
}

function previousMonth(key: string): string {
  const [year, month] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7);
}

/**
 * Compares the latest fully covered month with the one before it.
 * The first and last months of the data are often partial, so they only count
 * when the data reaches (close to) the edge of the month.
 */
export function monthOverMonth(monthly: MonthTotals[], dates: Date[], now = new Date()): MonthOverMonth | null {
  if (dates.length === 0) return null;

  const times = dates.map((d) => d.getTime()).sort((a, b) => a - b);
  const first = new Date(times[0]);
  const last = new Date(times[times.length - 1]);
  const firstKey = first.toISOString().slice(0, 7);
  const lastKey = last.toISOString().slice(0, 7);
  const daysInLastMonth = new Date(Date.UTC(last.getUTCFullYear(), last.getUTCMonth() + 1, 0)).getUTCDate();

  const firstIsFull = first.getUTCDate() <= 1 + EDGE_DAYS;
  const lastIsFull =
    lastKey < now.toISOString().slice(0, 7) && last.getUTCDate() >= daysInLastMonth - EDGE_DAYS;

  const full = new Map(
    monthly
      .filter((m) => (m.month !== firstKey || firstIsFull) && (m.month !== lastKey || lastIsFull))
      .map((m) => [m.month, m]),
  );

  const currentKey = [...full.keys()].sort().at(-1);
  if (!currentKey) return null;
  const current = full.get(currentKey)!;
  const previous = full.get(previousMonth(currentKey));
  if (!previous) return null;

  return {
    current: current.month,
    previous: previous.month,
    expenseChange: percentChange(current.expenses, previous.expenses),
    incomeChange: percentChange(current.income, previous.income),
  };
}
