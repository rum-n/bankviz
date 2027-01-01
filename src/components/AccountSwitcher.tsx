"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface Account {
  id: string;
  label: string;
  iban: string;
}

interface Props {
  accounts: Account[];
  value: string;
  onChange: (id: string | null) => void;
}

export default function AccountSwitcher({ accounts, value, onChange }: Props) {
  if (!accounts.length) return null;

  const items = [{ value: "all", label: "All Accounts" }, ...accounts.map((a) => ({ value: a.id, label: a.label }))];

  return (
    <Select items={items} value={value} onValueChange={onChange}>
      <SelectTrigger className="w-[220px]">
        <SelectValue placeholder="Select account" />
      </SelectTrigger>
      <SelectContent>
        {items.map((i) => (
          <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
