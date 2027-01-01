import { describe, expect, it } from "vitest";
import { resolvePeriod } from "./period";

const data = { from: "2025-11-10", to: "2026-12-20" };

describe("resolvePeriod", () => {
  it.each([
    ["all", data],
    ["2026", { from: "2026-01-01", to: "2026-12-31" }],
    ["last-3", { from: "2026-10-01", to: "2026-12-20" }],
    ["last-12", { from: "2026-01-01", to: "2026-12-20" }],
  ])("%s", (period, expected) => {
    expect(resolvePeriod(period, data)).toEqual(expected);
  });

  it("crosses year boundaries", () => {
    expect(resolvePeriod("last-3", { from: "2025-01-01", to: "2026-01-31" })?.from).toBe("2025-11-01");
  });

  it("handles custom dates, with open ends", () => {
    expect(resolvePeriod("custom", data, { from: "2026-02-03", to: "2026-04-05" })).toEqual({ from: "2026-02-03", to: "2026-04-05" });
    expect(resolvePeriod("custom", data, { from: "2026-02-03" })).toEqual({ from: "2026-02-03", to: data.to });
    expect(resolvePeriod("custom", data)).toEqual(data);
  });

  it("rejects invalid choices", () => {
    expect(resolvePeriod("custom", data, { from: "2026-04-05", to: "2026-02-03" })).toBeNull();
    expect(resolvePeriod("custom", data, { from: "2026-02-31" })).toBeNull();
    expect(resolvePeriod("last-0", data)).toBeNull();
    expect(resolvePeriod("nonsense", data)).toBeNull();
  });
});
