"use client";

import { useEffect, useState } from "react";
import SummaryCards from "@/components/dashboard/SummaryCards";
import MonthlyChart from "@/components/dashboard/MonthlyChart";
import CategoryChart from "@/components/dashboard/CategoryChart";
import BalanceChart from "@/components/dashboard/BalanceChart";
import TopMerchants from "@/components/dashboard/TopMerchants";
import CountryChart from "@/components/dashboard/CountryChart";
import KeyMetrics from "@/components/dashboard/KeyMetrics";
import WeekdayChart from "@/components/dashboard/WeekdayChart";
import AccountSwitcher from "@/components/AccountSwitcher";
import PeriodSelector, { type PeriodChoice } from "@/components/PeriodSelector";
import { formatDate } from "@/lib/format";
import type { DateRange } from "@/lib/period";
import { Button } from "@/components/ui/button";
import type { MonthOverMonth } from "@/lib/month-over-month";
import Link from "next/link";
import { Upload } from "lucide-react";

interface Stats {
  dataRange: DateRange | null;
  period: DateRange | null;
  totalDebit: number;
  totalCredit: number;
  net: number;
  monthly: { month: string; income: number; expenses: number }[];
  byCategory: { name: string; value: number }[];
  byCategoryByMonth: Record<string, { name: string; value: number }[]>;
  topMerchants: { name: string; total: number }[];
  byCountry: { name: string; total: number }[];
  avgDailySpend: number;
  avgWeeklySpend: number;
  savingsRate: number;
  mom: MonthOverMonth | null;
  byWeekday: { day: string; value: number }[];
  runningBalance: { date: string; balance: number }[];
}

interface Account {
  id: string;
  label: string;
  iban: string;
}

export default function DashboardPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedAccount, setSelectedAccount] = useState("all");
  const [choice, setChoice] = useState<PeriodChoice>({ period: "all", from: "", to: "" });
  const [dataRange, setDataRange] = useState<DateRange | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; stats: Stats | null } | null>(null);

  const params = new URLSearchParams({ period: choice.period });
  if (selectedAccount !== "all") params.set("accountId", selectedAccount);
  if (choice.period === "custom") {
    if (choice.from) params.set("from", choice.from);
    if (choice.to) params.set("to", choice.to);
  }
  const query = params.toString();
  // The selector explains this one; keep showing the last valid period meanwhile
  const invalidDates = choice.period === "custom" && !!choice.from && !!choice.to && choice.from > choice.to;

  const requestKey = `${query}:${attempt}`;
  const loading = !invalidDates && result?.key !== requestKey;
  const stats = result?.stats ?? null;

  useEffect(() => {
    fetch("/api/accounts")
      .then((r) => r.ok ? r.json() : [])
      .then((data) => Array.isArray(data) && setAccounts(data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (invalidDates) return;
    const controller = new AbortController();
    fetch(`/api/stats?${query}`, { signal: controller.signal })
      .then((r) => r.ok ? r.json() : null)
      .catch(() => null)
      .then((data) => {
        if (controller.signal.aborted) return;
        setResult({ key: requestKey, stats: data });
        if (data) setDataRange(data.dataRange);
      });
    return () => controller.abort();
  }, [query, requestKey, invalidDates]);

  const isEmpty = stats && stats.totalDebit === 0 && stats.totalCredit === 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-semibold">Overview</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {stats?.period
              ? `${formatDate(stats.period.from)} – ${formatDate(stats.period.to)}`
              : "Your financial summary"}
          </p>
        </div>
        <div className="flex items-center flex-wrap gap-2">
          <PeriodSelector value={choice} dataRange={dataRange} onChange={setChoice} />
          <AccountSwitcher accounts={accounts} value={selectedAccount} onChange={(v) => setSelectedAccount(v ?? "all")} />
        </div>
      </div>

      {!loading && !stats && (
        <div role="alert" className="text-center py-20 space-y-4">
          <p className="text-muted-foreground">Couldn&apos;t load your statistics.</p>
          <Button variant="outline" onClick={() => setAttempt((a) => a + 1)}>Try again</Button>
        </div>
      )}

      {isEmpty && stats.dataRange && (
        <p className="text-center py-20 text-muted-foreground">No income or spending in this period.</p>
      )}

      {isEmpty && !stats.dataRange && (
        <div className="text-center py-20 space-y-4">
          <p className="text-muted-foreground">No transactions yet.</p>
          <Link href="/upload">
            <Button className="gap-2">
              <Upload size={16} />
              Upload your first statement
            </Button>
          </Link>
        </div>
      )}

      {!isEmpty && stats && (
        <>
          <SummaryCards totalCredit={stats.totalCredit} totalDebit={stats.totalDebit} net={stats.net} />

          <KeyMetrics
            avgDailySpend={stats.avgDailySpend}
            avgWeeklySpend={stats.avgWeeklySpend}
            savingsRate={stats.savingsRate}
            mom={stats.mom}
          />

          <MonthlyChart data={stats.monthly} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <CategoryChart data={stats.byCategory} byMonth={stats.byCategoryByMonth} />
            <WeekdayChart data={stats.byWeekday} />
          </div>

          <BalanceChart data={stats.runningBalance} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <TopMerchants data={stats.topMerchants} />
            <CountryChart data={stats.byCountry} />
          </div>
        </>
      )}

      {loading && (
        <div className="text-center py-20 text-muted-foreground text-sm">Loading…</div>
      )}
    </div>
  );
}
