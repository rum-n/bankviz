import { describe, expect, it } from "vitest";
import { monthOverMonth } from "./month-over-month";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const m = (month: string, expenses: number, income = 100) => ({ month, expenses, income });
const months = [m("2026-01", 50), m("2026-02", 100), m("2026-03", 150), m("2026-04", 10)];

describe("monthOverMonth", () => {
  it("ignores a partial latest month", () => {
    const r = monthOverMonth(months, [d("2026-01-01"), d("2026-04-05")], d("2026-04-06"));
    expect(r).toMatchObject({ current: "2026-03", previous: "2026-02", expenseChange: 50 });
  });

  it("ignores an ended month whose data stops early", () => {
    const r = monthOverMonth(months, [d("2026-01-01"), d("2026-04-05")], d("2026-06-01"));
    expect(r?.current).toBe("2026-03");
  });

  it("uses the latest month once it is covered", () => {
    const r = monthOverMonth(months, [d("2026-01-01"), d("2026-04-29")], d("2026-05-01"));
    expect(r).toMatchObject({ current: "2026-04", previous: "2026-03" });
  });

  it("returns null without two consecutive full months", () => {
    expect(monthOverMonth([], [])).toBeNull();
    // January starts mid-month, so February has nothing to compare with
    expect(monthOverMonth(months.slice(0, 2), [d("2026-01-15"), d("2026-02-28")], d("2026-03-02"))).toBeNull();
    // Gap in February
    expect(monthOverMonth([months[0], months[2]], [d("2026-01-01"), d("2026-03-31")], d("2026-04-02"))).toBeNull();
  });
});
