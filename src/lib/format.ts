/** "2026-03" -> "Mar 26" */
export function formatMonth(key: string): string {
  const [year, month] = key.split("-");
  const name = new Date(Number(year), Number(month) - 1).toLocaleString("en-US", { month: "short" });
  return `${name} ${year.slice(2)}`;
}
