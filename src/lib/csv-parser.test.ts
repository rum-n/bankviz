import { describe, expect, it } from "vitest";
import { categorize, parseCSV } from "./csv-parser";

const IBAN = "BG00TEST00000000000001";

function row(o: { date?: string; desc?: string; merchant?: string; debit?: string; credit?: string; txDate?: string; time?: string } = {}) {
  const date = o.date ?? "02.03.2026";
  return [date, date, o.desc ?? "Плащане", o.merchant ?? "BGR SOFIA SHOP", "", "POS", "", "", "", o.debit ?? "", o.credit ?? "", o.txDate ?? date, o.time ?? "10:00"];
}

function csv(...rows: string[][]) {
  const header = [["Сметка", `${IBAN} EUR`], ["ИМЕ НА ТИТУЛЯР", "TEST HOLDER"]];
  while (header.length < 14) header.push([`header ${header.length}`, ""]);
  return [...header, ...rows].map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
}

describe("parseCSV", () => {
  it("reads account, amounts, dates and merchant", () => {
    const result = parseCSV(csv(row({ debit: "1.234,56", txDate: "28.02.2026" })));
    expect(result).toMatchObject({ iban: IBAN, currency: "EUR", invalidRows: 0 });
    expect(result.transactions[0]).toMatchObject({
      debit: 1234.56,
      credit: null,
      merchant: "SOFIA SHOP",
      merchantCountry: "BGR",
      accountingDate: new Date("2026-03-02T00:00:00Z"),
      transactionDate: new Date("2026-02-28T00:00:00Z"),
    });
  });

  it("keeps identical same-day purchases apart, with stable hashes", () => {
    const text = csv(row({ debit: "2,00", time: "09:00" }), row({ debit: "2,00", time: "17:00" }));
    const hashes = parseCSV(text).transactions.map((t) => t.importHash);
    expect(new Set(hashes).size).toBe(2);
    expect(parseCSV(text).transactions.map((t) => t.importHash)).toEqual(hashes);
    // The first must match a file with one such row, or old imports would be duplicated
    expect(parseCSV(csv(row({ debit: "2,00" }))).transactions[0].importHash).toBe(hashes[0]);
  });

  it("counts rows with unreadable dates", () => {
    const result = parseCSV(csv(row({ debit: "1,00" }), row({ date: "Total" })));
    expect(result.transactions).toHaveLength(1);
    expect(result.invalidRows).toBe(1);
  });

  it("rejects files without an account", () => {
    expect(() => parseCSV("a,b\nc,d")).toThrow(/IBAN/);
  });
});

describe("categorize", () => {
  it.each([
    ["ВИК СОФИЯ", "Utilities"],
    ["ВИКТОР ИВАНОВ", "Other"],
    ["Сума на превода", "Transfers"],
    ["Кредитен превод", "Transfers"],
    ["Вноска по кредит", "Loan"],
    ["CITY BUS", "Transport"],
    ["BUSINESS CENTER", "Other"],
    ["SKY BAR", "Dining"],
    ["BARBER SHOP", "Other"],
    ["ATM12345", "Cash"],
    ["MINIMARKET 7", "Groceries"],
    ["COFFEE HOUSE", "Dining"],
  ])("%s -> %s", (merchant, expected) => {
    expect(categorize("", merchant, "", "")).toBe(expected);
  });

  it("treats own-name transfers as internal", () => {
    expect(categorize("", "Test Holder", "", "TEST HOLDER")).toBe("Internal Transfer");
  });
});
