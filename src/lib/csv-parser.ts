import Papa from "papaparse";
import crypto from "crypto";

export interface ParsedTransaction {
  accountingDate: Date;
  valueDate: Date;
  description: string;
  merchant: string;
  merchantCountry: string;
  accountNumber: string;
  transactionType: string;
  reference: string;
  debit: number | null;
  credit: number | null;
  category: string;
  transactionDate: Date;
  transactionTime: string;
  importHash: string;
}

export interface ParsedCSV {
  iban: string;
  label: string;
  currency: string;
  transactions: ParsedTransaction[];
  /** Rows left out because a date could not be read */
  invalidRows: number;
}

function parseEuropeanFloat(val: string): number | null {
  if (!val || val.trim() === "") return null;
  // "1.234,56" -> 1234.56  or  "240,93" -> 240.93
  const cleaned = val.trim().replace(/\./g, "").replace(",", ".");
  const n = parseFloat(cleaned);
  return isNaN(n) ? null : n;
}

function parseDate(val: string): Date {
  // "02.03.2026" -> Date
  const [d, m, y] = val.trim().split(".");
  return new Date(`${y}-${m}-${d}T00:00:00.000Z`);
}

function stripHtml(val: string): string {
  return val.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").trim();
}

function extractCountry(merchant: string): { country: string; name: string } {
  // "BGR SOFIA FANTASTICO GROUP LTD" -> country: "BGR", name: "SOFIA FANTASTICO GROUP LTD"
  const match = merchant.match(/^([A-Z]{2,3})\s+(.+)$/);
  if (match) {
    return { country: match[1], name: match[2].trim() };
  }
  return { country: "", name: merchant.trim() };
}

// Matches whole words only. \b is ASCII-only in JS, so it can't be used for Cyrillic.
// Use this for short keywords that occur inside unrelated words (ВИК in ВИКТОР, BAR in BARBER).
function words(pattern: string): string {
  return `(?<!\\p{L})(?:${pattern})(?!\\p{L})`;
}

function rule(category: string, ...patterns: string[]) {
  return { category, match: new RegExp(patterns.join("|"), "iu") };
}

// First match wins
const CATEGORY_RULES = [
  rule("Utilities", "КОМУНАЛНИ|ВИВАКОМ|VIVACOM|ТЕЛЕКОМУНИКАЦИЯ|ЕЛЕКТРО|ТОПЛОФ|UTILITY", words("ВИК|ВОДА|ТЕЦ|GAS")),
  // "Кредитен превод" is a credit transfer, not a loan
  rule("Loan", "ЗАЕМ|КРЕДИТ(?!(?:ЕН|НИ)\\s+ПРЕВОД)|MORTGAGE", words("LOANS?")),
  rule("Cash", "ТЕГЛЕНЕ", words("ATM|CASH")),
  rule("Transfers", "REVOLUT|P2P"),
  rule("Subscriptions", "APPLE|NETFLIX|SPOTIFY|YOUTUBE|GOOGLE|MICROSOFT|ADOBE|AMAZON|SUBSCRIPTION"),
  rule("Fuel", "PETROL|FUEL|БЕНЗИН|REPSOL", words("SHELL|OMV|BP|ГАЗ")),
  rule("Transport", "TRANSIT|ТАКСИ|TAXI|RAILWAY|MOSKO|AUTOBUS", words("METRO|BUS|UBER|BOLT|TRAINS?|TRAINLINE")),
  rule("Groceries", "KAUFLAND|LIDL|BILLA|FANTASTICO|CARREFOUR|MARKET(?!ING)|МАГАЗИН|ХРАНИТ", words("SPAR")),
  rule("Dining", "RESTAURANT|CAFE|COFFEE|FOOD|PIZZA|БИСТРО|РЕСТОРАН|GOZBA|BUREK|BISTRO|PAVILLON", words("BAR")),
  rule("Health", "PHARMACY|АПТЕКА|DOCTOR|HOSPITAL|MEDICAL"),
  rule("Insurance", "INSURANCE|ЗАСТРАХОВ|ГЕНЕРАЛИ|ALLIANZ", words("DZI")),
  rule("Bank Fees", "ТАКСА", words("FEES?|CHARGES?")),
  rule("Accommodation", "HOTEL|AIRBNB|BOOKING\\.COM|HOSTEL"),
  rule("Travel", "TRAVEL|FLIGHT|AIRLINE|RYANAIR|WIZZAIR|EASYJET"),
  rule("Transfers", "TRANSFER|ПРЕВОД"),
];

export function categorize(description: string, merchant: string, type: string, holderName: string): string {
  // Own-name merchant = transfer to own account, not an expense
  if (holderName && merchant.toUpperCase() === holderName.toUpperCase()) {
    return "Internal Transfer";
  }
  const text = `${description} ${merchant} ${type}`.toUpperCase();
  for (const rule of CATEGORY_RULES) {
    if (rule.match.test(text)) return rule.category;
  }
  return "Other";
}

export function parseCSV(csvText: string): ParsedCSV {
  const result = Papa.parse<string[]>(csvText, {
    skipEmptyLines: true,
  });

  const rows = result.data as string[][];

  // Extract metadata from header rows
  let iban = "";
  let currency = "EUR";
  let holderName = "";

  for (const row of rows.slice(0, 13)) {
    const key = row[0]?.trim() ?? "";
    const val = row[1]?.trim() ?? "";
    if (key === "Сметка" || key.toLowerCase() === "сметка") {
      const parts = val.split(" ");
      iban = parts[0] ?? val;
      currency = parts[1] ?? "EUR";
    }
    if (key === "ИМЕ НА ТИТУЛЯР" || key.toUpperCase().includes("ТИТУЛЯР")) {
      holderName = val;
    }
  }

  if (!iban) {
    throw new Error("Could not find account IBAN in CSV header");
  }

  // Row at index 13 (0-based) is the column header row
  // Transactions start at index 14
  const transactions: ParsedTransaction[] = [];
  const seenHashes = new Map<string, number>();
  let invalidRows = 0;

  for (const row of rows.slice(14)) {
    if (!row[0] || row[0].trim() === "") continue;

    const accountingDateStr = row[0]?.trim() ?? "";
    const valueDateStr = row[1]?.trim() ?? "";
    const rawDescription = row[2]?.trim() ?? "";
    const rawMerchant = row[3]?.trim() ?? "";
    const accountNumber = row[4]?.trim() ?? "";
    const transactionType = row[5]?.trim() ?? "";
    const reference = row[6]?.trim() ?? "";
    const debitStr = row[9]?.trim() ?? "";
    const creditStr = row[10]?.trim() ?? "";
    const dateStr = row[11]?.trim() ?? "";
    const timeStr = row[12]?.trim() ?? "";

    const description = stripHtml(rawDescription);
    const { country: merchantCountry, name: merchant } = extractCountry(rawMerchant);
    const debit = parseEuropeanFloat(debitStr);
    const credit = parseEuropeanFloat(creditStr);

    const accountingDate = parseDate(accountingDateStr);
    const valueDate = parseDate(valueDateStr);
    const transactionDate = parseDate(dateStr || accountingDateStr);

    if ([accountingDate, valueDate, transactionDate].some((d) => isNaN(d.getTime()))) {
      invalidRows++;
      continue;
    }

    const category = categorize(description, merchant, transactionType, holderName);

    const hashSource = `${accountingDateStr}|${rawDescription}|${debitStr}|${creditStr}|${iban}`;
    // Identical rows in one file are separate purchases, so repeats get a numbered hash.
    // The first keeps the plain hash, which is what already-imported rows have.
    const occurrence = seenHashes.get(hashSource) ?? 0;
    seenHashes.set(hashSource, occurrence + 1);
    const importHash = crypto
      .createHash("sha256")
      .update(occurrence === 0 ? hashSource : `${hashSource}|#${occurrence}`)
      .digest("hex");

    transactions.push({
      accountingDate,
      valueDate,
      description,
      merchant,
      merchantCountry,
      accountNumber,
      transactionType,
      reference,
      debit,
      credit,
      category,
      transactionDate,
      transactionTime: timeStr,
      importHash,
    });
  }

  const label = `${iban.slice(0, 4)}...${iban.slice(-4)} ${currency}`;

  return { iban, label, currency, transactions, invalidRows };
}
