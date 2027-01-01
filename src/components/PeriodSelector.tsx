"use client";

import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { DateRange } from "@/lib/period";

export interface PeriodChoice {
  period: string; // see resolvePeriod
  from: string;
  to: string;
}

interface Props {
  value: PeriodChoice;
  /** Span of the available transactions */
  dataRange: DateRange | null;
  onChange: (value: PeriodChoice) => void;
}

export default function PeriodSelector({ value, dataRange, onChange }: Props) {
  const years: string[] = [];
  if (dataRange) {
    for (let y = Number(dataRange.to.slice(0, 4)); y >= Number(dataRange.from.slice(0, 4)); y--) years.push(String(y));
  }

  const items = [
    { value: "all", label: "All time" },
    ...years.map((y) => ({ value: y, label: y })),
    { value: "last-3", label: "Last 3 months" },
    { value: "last-6", label: "Last 6 months" },
    { value: "last-12", label: "Last 12 months" },
    { value: "custom", label: "Custom dates" },
  ];

  function handlePeriodChange(period: string | null) {
    onChange({
      period: period ?? "all",
      from: value.from || dataRange?.from || "",
      to: value.to || dataRange?.to || "",
    });
  }

  const reversed = value.period === "custom" && !!value.from && !!value.to && value.from > value.to;

  return (
    <div className="flex items-center flex-wrap gap-2">
      <Select items={items} value={value.period} onValueChange={handlePeriodChange}>
        <SelectTrigger className="w-[160px]" aria-label="Period">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((i) => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}
        </SelectContent>
      </Select>

      {value.period === "custom" && (
        <>
          <Input
            type="date"
            aria-label="From"
            aria-invalid={reversed}
            className="w-36 dark:scheme-dark"
            value={value.from}
            onChange={(e) => onChange({ ...value, from: e.target.value })}
          />
          <span className="text-muted-foreground text-sm">to</span>
          <Input
            type="date"
            aria-label="To"
            aria-invalid={reversed}
            className="w-36 dark:scheme-dark"
            value={value.to}
            onChange={(e) => onChange({ ...value, to: e.target.value })}
          />
          {reversed && <p role="alert" className="text-xs text-destructive">Start date is after end date.</p>}
        </>
      )}
    </div>
  );
}
