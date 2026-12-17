"use client";

import { useProfile } from "../ProfileProvider";
import { addDays, type DateKey } from "@/lib/dates";
import { billsInPeriod, monthPeriod } from "@/lib/money";
import { useMoney } from "./useMoney";

/** Today's spending and the unpaid bills due within `days` days (or overdue). */
export function useMoneyToday(today: DateKey, days = 3) {
  const profile = useProfile();
  const on = !profile || profile.sections.includes("money");
  const p = monthPeriod(today, profile?.money_settings?.monthStartDay ?? 1);
  const money = useMoney(p.start, p.end);
  const spentToday = money.entries.filter((e) => e.date === today && e.kind === "expense").reduce((s, e) => s + e.amount, 0);
  const due = billsInPeriod(money.bills, money.entries, p).filter((b) => !b.paid && b.due <= addDays(today, days));
  return { on, loaded: money.loaded, spentToday, due, payBill: money.addEntry };
}
