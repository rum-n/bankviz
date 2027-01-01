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
import { Button } from "@/components/ui/button";
import type { MonthOverMonth } from "@/lib/month-over-month";
import Link from "next/link";
import { Upload } from "lucide-react";

interface Stats {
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
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; stats: Stats | null } | null>(null);

  const requestKey = `${selectedAccount}:${attempt}`;
  const loading = result?.key !== requestKey;
  const stats = result?.stats ?? null;

  useEffect(() => {
    fetch("/api/accounts")
      .then((r) => r.ok ? r.json() : [])
      .then((data) => Array.isArray(data) && setAccounts(data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const params = selectedAccount !== "all" ? `?accountId=${selectedAccount}` : "";
    fetch(`/api/stats${params}`, { signal: controller.signal })
      .then((r) => r.ok ? r.json() : null)
      .catch(() => null)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ key: requestKey, stats: data });
      });
    return () => controller.abort();
  }, [selectedAccount, requestKey]);

  const isEmpty = !loading && stats && stats.totalDebit === 0 && stats.totalCredit === 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-semibold">Overview</h1>
          <p className="text-xs text-muted-foreground mt-0.5">Your financial summary</p>
        </div>
        <AccountSwitcher accounts={accounts} value={selectedAccount} onChange={(v) => setSelectedAccount(v ?? "all")} />
      </div>

      {!loading && !stats && (
        <div role="alert" className="text-center py-20 space-y-4">
          <p className="text-muted-foreground">Couldn&apos;t load your statistics.</p>
          <Button variant="outline" onClick={() => setAttempt((a) => a + 1)}>Try again</Button>
        </div>
      )}

      {isEmpty && (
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
