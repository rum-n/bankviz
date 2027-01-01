import { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parseCSV } from "@/lib/csv-parser";

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const formData = await request.formData();
  const file = formData.get("file") as File | null;

  if (!file) return Response.json({ error: "No file provided" }, { status: 400 });

  const text = await file.text();

  let parsed;
  try {
    parsed = parseCSV(text);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Parse error";
    return Response.json({ error: message }, { status: 422 });
  }

  try {
    const account = await prisma.account.upsert({
      where: { iban: parsed.iban },
      update: {},
      create: {
        iban: parsed.iban,
        label: parsed.label,
        currency: parsed.currency,
      },
    });

    // Skips only importHash conflicts; any other error fails the whole import
    const { count: imported } = await prisma.transaction.createMany({
      data: parsed.transactions.map((tx) => ({ ...tx, accountId: account.id })),
      skipDuplicates: true,
    });

    return Response.json({
      imported,
      skipped: parsed.transactions.length - imported,
      invalidRows: parsed.invalidRows,
      accountId: account.id,
    });
  } catch (err) {
    console.error("/api/upload error:", err);
    return Response.json({ error: "Could not save transactions. Nothing was imported." }, { status: 500 });
  }
}
