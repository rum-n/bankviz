/** Inclusive dates, "YYYY-MM-DD" */
export interface DateRange { from: string; to: string; }

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/**
 * Turns a period choice into dates. `data` is the span of the available transactions.
 *
 * - "all"
 * - "2026": a calendar year
 * - "last-3": the 3 calendar months ending with the latest month that has data, not today's,
 *   because statements are uploaded after the fact
 * - "custom": `from` and/or `to`; a missing end is open
 *
 * Returns null if the choice is invalid.
 */
export function resolvePeriod(
  period: string,
  data: DateRange,
  custom: { from?: string | null; to?: string | null } = {},
): DateRange | null {
  if (period === "all") return data;

  if (/^\d{4}$/.test(period)) return { from: `${period}-01-01`, to: `${period}-12-31` };

  const last = period.match(/^last-([1-9]\d?)$/);
  if (last) {
    const [year, month] = data.to.split("-").map(Number);
    const start = new Date(Date.UTC(year, month - Number(last[1]), 1));
    return { from: start.toISOString().slice(0, 10), to: data.to };
  }

  if (period === "custom") {
    const from = custom.from || data.from;
    const to = custom.to || data.to;
    if (!isDate(from) || !isDate(to)) return null;
    // Both given in the wrong order is a mistake; one open end past the data is just empty
    if (custom.from && custom.to && from > to) return null;
    return { from, to };
  }

  return null;
}
