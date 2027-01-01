/**
 * Re-runs the category rules in src/lib/csv-parser.ts on transactions already in the database.
 *
 *   npm run recategorize              preview only
 *   npm run recategorize -- --apply   save the changes
 *
 * Never touches categories set by hand, or internal transfers (those are detected from the
 * account holder's name, which is only known at import).
 */
import "dotenv/config";
import { prisma } from "../src/lib/db";
import { categorize } from "../src/lib/csv-parser";

const SAMPLE_SIZE = 5;
const BATCH_SIZE = 1000;

interface Change {
  from: string;
  to: string;
  ids: string[];
  names: Map<string, number>;
}

async function main() {
  const args = process.argv.slice(2);
  const unknown = args.filter((a) => a !== "--apply");
  if (unknown.length > 0) throw new Error(`Unknown option: ${unknown.join(" ")}. The only option is --apply.`);
  const apply = args.includes("--apply");

  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set.");
  const url = new URL(process.env.DATABASE_URL);
  console.log(`Database: ${url.host}${url.pathname}`);

  const transactions = await prisma.transaction.findMany({
    where: { categoryOverride: false, category: { not: "Internal Transfer" } },
    select: { id: true, description: true, merchant: true, transactionType: true, category: true },
  });

  const changes = new Map<string, Change>();
  for (const t of transactions) {
    const to = categorize(t.description, t.merchant, t.transactionType, "");
    if (to === t.category) continue;
    const key = `${t.category} -> ${to}`;
    const change = changes.get(key) ?? { from: t.category, to, ids: [], names: new Map<string, number>() };
    change.ids.push(t.id);
    const name = t.merchant || t.description || "(no description)";
    change.names.set(name, (change.names.get(name) ?? 0) + 1);
    changes.set(key, change);
  }

  const sorted = [...changes.values()].sort((a, b) => b.ids.length - a.ids.length);
  const total = sorted.reduce((n, c) => n + c.ids.length, 0);
  console.log(`Checked ${transactions.length} transactions, ${total} would change category.`);

  for (const { from, to, ids, names } of sorted) {
    console.log(`\n${from} -> ${to}: ${ids.length}`);
    const top = [...names].sort((a, b) => b[1] - a[1]);
    for (const [name, count] of top.slice(0, SAMPLE_SIZE)) console.log(`  ${count} x ${name}`);
    if (top.length > SAMPLE_SIZE) console.log(`  ...and ${top.length - SAMPLE_SIZE} more`);
  }

  if (total === 0) return;
  if (!apply) {
    console.log("\nPreview only, nothing was saved. To save: npm run recategorize -- --apply");
    return;
  }

  // One transaction, so a failure leaves everything as it was
  const updates = sorted.flatMap(({ from, to, ids }) => {
    const batches = [];
    for (let i = 0; i < ids.length; i += BATCH_SIZE) {
      batches.push(
        prisma.transaction.updateMany({
          // Re-check the old state in case it was edited by hand since it was read
          where: { id: { in: ids.slice(i, i + BATCH_SIZE) }, category: from, categoryOverride: false },
          data: { category: to },
        }),
      );
    }
    return batches;
  });
  const results = await prisma.$transaction(updates);
  console.log(`\nSaved: ${results.reduce((n, r) => n + r.count, 0)} transactions updated.`);
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
