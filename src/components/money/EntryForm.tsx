"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { DateKey } from "@/lib/dates";
import {
  categoryColor,
  formatBaht,
  moneyBg,
  parseAmount,
  type MoneyCard,
  type MoneyCategory,
  type MoneyEntry,
  type MoneyKind,
} from "@/lib/money";
import { CardPicker } from "./CardPicker";

export const moneyField = "rounded-xl border border-line bg-paper px-3 py-2 text-[15px] outline-none focus:border-sage";

/** Add an expense or income, or edit one (with `entry`). */
export function EntryForm({
  categories,
  cards = [],
  entry,
  defaultDate,
  amountRef,
  onSave,
  onDelete,
  onCancel,
  autoFocus,
}: {
  categories: MoneyCategory[];
  cards?: MoneyCard[];
  entry?: MoneyEntry;
  defaultDate: DateKey;
  amountRef?: React.Ref<HTMLInputElement>;
  onSave: (e: Omit<MoneyEntry, "id">) => void;
  onDelete?: () => void;
  onCancel?: () => void;
  autoFocus?: boolean;
}) {
  const t = useTranslations("Money");
  const [kind, setKind] = useState<MoneyKind>(entry?.kind ?? "expense");
  const [amount, setAmount] = useState(entry ? String(entry.amount) : "");
  const [note, setNote] = useState(entry?.note ?? "");
  const [date, setDate] = useState<DateKey>(entry?.date ?? defaultDate);
  const [categoryId, setCategoryId] = useState<string | null>(entry?.category_id ?? null);
  const [cardId, setCardId] = useState<string | null>(entry?.card_id ?? null);
  const [added, setAdded] = useState<string | null>(null);

  const value = parseAmount(amount);
  const choices = categories.filter((c) => c.kind === kind && (!c.archived_at || c.id === categoryId));
  const hasCards = cards.some((c) => !c.archived_at || c.id === cardId);
  const ready = value !== null && date;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    onSave({
      kind,
      amount: value!,
      note: note.trim().slice(0, 200) || null,
      date,
      category_id: categoryId,
      bill_id: entry?.bill_id ?? null,
      card_id: kind === "expense" ? cardId : null,
    });
    if (!entry) {
      setAdded(t(kind === "income" ? "addedIncome" : "addedExpense", { amount: formatBaht(value!) }));
      setAmount("");
      setNote("");
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      {entry && <h2 className="text-xl font-bold tracking-tight">{t("editTitle")}</h2>}
      <div role="tablist" className="flex self-start rounded-full bg-paper p-0.5">
        {(["expense", "income"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={kind === k}
            onClick={() => {
              setKind(k);
              setCategoryId(null);
            }}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${kind === k ? "bg-ink text-paper" : "text-muted hover:text-ink"}`}
          >
            {t(k)}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-2">
        <input
          id={amountRef ? "money-amount" : undefined}
          ref={amountRef}
          autoFocus={autoFocus}
          inputMode="decimal"
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value);
            setAdded(null);
          }}
          placeholder="฿0"
          aria-label={t("amount")}
          className={`${moneyField} font-semibold`}
        />
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={kind === "income" ? t("notePlaceholderIncome") : t("notePlaceholder")}
          aria-label={t("note")}
          maxLength={200}
          className={moneyField}
        />
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          aria-label={t("date")}
          className={`${moneyField} col-span-2 sm:w-48`}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{t("category")}</p>
        <div className="flex flex-wrap gap-1.5">
          {choices.map((c) => {
            const on = c.id === categoryId;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                onClick={() => setCategoryId(on ? null : c.id)}
                className={`flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm ${
                  on ? "border-ink bg-ink text-paper" : "border-line bg-card hover:bg-sage-tint"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${moneyBg[categoryColor(c)]}`} />
                {c.name}
              </button>
            );
          })}
        </div>
      </div>
      {kind === "expense" && hasCards && (
        <div className="flex flex-col gap-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{t("paidWith")}</p>
          <CardPicker cards={cards} value={cardId} onChange={setCardId} noneLabel={t("myMoney")} />
        </div>
      )}
      {added && (
        <p role="status" className="text-sm text-sage">
          ✓ {added}
        </p>
      )}
      <div className="flex items-center gap-2 pt-1">
        {onDelete && (
          <button type="button" onClick={onDelete} className="rounded-full px-3 py-2.5 text-sm font-medium text-clay hover:bg-clay/10">
            {t("delete")}
          </button>
        )}
        <div className="ml-auto flex gap-2">
          {onCancel && (
            <button type="button" onClick={onCancel} className="rounded-full px-4 py-2.5 font-medium text-ink-soft hover:text-ink">
              {t("cancel")}
            </button>
          )}
          <button
            type="submit"
            disabled={!ready}
            className={`rounded-full bg-sage px-5 py-2.5 font-semibold text-white disabled:opacity-40 dark:text-paper ${entry ? "" : "w-full sm:w-auto"}`}
          >
            {entry ? t("save") : kind === "income" ? t("addIncome") : t("addExpense")}
          </button>
        </div>
      </div>
    </form>
  );
}
