"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { useProfile, useSaveProfile } from "../ProfileProvider";
import {
  MONEY_COLORS,
  categoryColor,
  clampStartDay,
  moneyBg,
  parseAmount,
  type MoneyCategory,
  type MoneyKind,
} from "@/lib/money";
import { moneyField } from "./EntryForm";
import type { MoneyApi } from "./useMoney";

type Draft = MoneyCategory & { budgetText: string };

/** Categories with their monthly budgets, the overall budget and the month's first day. */
export function BudgetsForm({ money, onClose }: { money: MoneyApi; onClose: () => void }) {
  const t = useTranslations("Money");
  const profile = useProfile();
  const saveProfile = useSaveProfile();
  const settings = profile?.money_settings ?? {};
  const [kind, setKind] = useState<MoneyKind>("expense");
  const [drafts, setDrafts] = useState<Draft[]>(() =>
    money.categories.map((c) => ({ ...c, budgetText: c.monthly_budget ? String(c.monthly_budget) : "" })),
  );
  const [total, setTotal] = useState(settings.monthlyBudget ? String(settings.monthlyBudget) : "");
  const [startDay, setStartDay] = useState(String(settings.monthStartDay ?? 1));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const edit = (id: string, patch: Partial<Draft>) => setDrafts((list) => list.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  const shown = drafts.filter((d) => d.kind === kind && !d.archived_at);

  async function save() {
    setSaving(true);
    for (const d of drafts) {
      const { budgetText, ...cat } = d;
      const next: MoneyCategory = {
        ...cat,
        name: cat.name.trim().slice(0, 40) || t("untitled"),
        monthly_budget: cat.kind === "expense" ? parseAmount(budgetText) : null,
      };
      const old = money.categories.find((c) => c.id === d.id);
      if (!old && !cat.name.trim()) continue; // a new row left empty
      if (!old || JSON.stringify(old) !== JSON.stringify(next)) money.saveCategory(next);
    }
    const nextSettings = { monthStartDay: clampStartDay(Number(startDay) || 1), monthlyBudget: parseAmount(total) };
    if (JSON.stringify(nextSettings) !== JSON.stringify({ monthStartDay: settings.monthStartDay ?? 1, monthlyBudget: settings.monthlyBudget ?? null })) {
      const err = await saveProfile({ money_settings: nextSettings });
      if (err) {
        setError(err);
        setSaving(false);
        return;
      }
    }
    onClose();
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-bold tracking-tight">{t("budgetsTitle")}</h2>
        <p className="text-sm text-muted">{t("budgetsHint")}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("totalBudget")}
          <input inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} placeholder={t("optional")} className={`${moneyField} font-normal`} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("monthStarts")}
          <input type="number" min={1} max={28} value={startDay} onChange={(e) => setStartDay(e.target.value)} className={`${moneyField} font-normal`} />
        </label>
      </div>
      <p className="-mt-2 text-xs text-muted">{t("monthStartsHint")}</p>

      <div role="tablist" className="flex self-start rounded-full bg-paper p-0.5">
        {(["expense", "income"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={kind === k}
            onClick={() => setKind(k)}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${kind === k ? "bg-ink text-paper" : "text-muted hover:text-ink"}`}
          >
            {t(k === "expense" ? "expenseCategories" : "incomeCategories")}
          </button>
        ))}
      </div>
      <ul className="flex flex-col gap-2">
        {shown.map((d) => (
          <li key={d.id} className="flex items-center gap-2">
            <button
              type="button"
              aria-label={t("changeColour")}
              onClick={() => {
                const i = MONEY_COLORS.indexOf(categoryColor(d));
                edit(d.id, { color: MONEY_COLORS[(i + 1) % MONEY_COLORS.length] });
              }}
              className={`h-6 w-6 shrink-0 rounded-full ${moneyBg[categoryColor(d)]}`}
            />
            <input value={d.name} onChange={(e) => edit(d.id, { name: e.target.value })} maxLength={40} aria-label={t("categoryName")} className={`${moneyField} min-w-0 flex-1 py-1.5`} />
            {kind === "expense" && (
              <input
                inputMode="decimal"
                value={d.budgetText}
                onChange={(e) => edit(d.id, { budgetText: e.target.value })}
                placeholder={t("budgetPlaceholder")}
                aria-label={t("budgetFor", { name: d.name })}
                className={`${moneyField} w-28 py-1.5`}
              />
            )}
            <button
              type="button"
              aria-label={t("removeCategory", { name: d.name })}
              onClick={() => edit(d.id, { archived_at: new Date().toISOString() })}
              className="h-8 w-8 shrink-0 rounded-full text-muted hover:bg-clay/10 hover:text-clay"
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() =>
          setDrafts((list) => [
            ...list,
            {
              id: crypto.randomUUID(),
              kind,
              name: "",
              color: MONEY_COLORS[list.length % MONEY_COLORS.length],
              monthly_budget: null,
              sort_order: Math.max(0, ...list.map((c) => c.sort_order)) + 1,
              archived_at: null,
              budgetText: "",
            },
          ])
        }
        className="h-9 rounded-xl border border-dashed border-line text-sm font-medium text-sage hover:bg-sage-tint"
      >
        + {t("addCategory")}
      </button>
      {error && <p className="text-sm text-clay">{error}</p>}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onClose} className="rounded-full px-4 py-2.5 font-medium text-ink-soft hover:text-ink">
          {t("cancel")}
        </button>
        <button type="button" disabled={saving} onClick={save} className="rounded-full bg-sage px-5 py-2.5 font-semibold text-white disabled:opacity-40 dark:text-paper">
          {t("save")}
        </button>
      </div>
    </div>
  );
}
