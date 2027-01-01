/** "2026-03" -> "Mar 26" */
export function formatMonth(key: string): string {
  const [year, month] = key.split("-");
  const name = new Date(Number(year), Number(month) - 1).toLocaleString("en-US", { month: "short" });
  return `${name} ${year.slice(2)}`;
}

/** "2026-03-02" -> "2 Mar 2026" */
export function formatDate(date: string): string {
  return `${Number(date.slice(8))} ${formatMonth(date).slice(0, 3)} ${date.slice(0, 4)}`;
}
