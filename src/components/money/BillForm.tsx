"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { categoryColor, moneyBg, parseAmount, type MoneyBill, type MoneyCard, type MoneyCategory, type MoneyWallet, type PaidWith } from "@/lib/money";
import { moneyField } from "./EntryForm";
import { PayPicker } from "./PayPicker";

/** Add or edit a bill that comes back every month. */
export function BillForm({
  bill,
  categories,
  wallets,
  cards,
  onSave,
  onDelete,
  onCancel,
}: {
  bill: MoneyBill | null;
  categories: MoneyCategory[];
  wallets: MoneyWallet[];
  cards: MoneyCard[];
  onSave: (b: MoneyBill) => void;
  onDelete: (id: string) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("Money");
  const [name, setName] = useState(bill?.name ?? "");
  const [amount, setAmount] = useState(bill ? String(bill.amount) : "");
  const [day, setDay] = useState(String(bill?.due_day ?? 1));
  const [categoryId, setCategoryId] = useState<string | null>(bill?.category_id ?? null);
  const [paid, setPaid] = useState<PaidWith>({ wallet_id: bill?.wallet_id ?? null, card_id: bill?.card_id ?? null });
  const showPaid = Boolean(paid.wallet_id || paid.card_id) || [...wallets, ...cards].some((a) => !a.archived_at);
  const value = parseAmount(amount);
  const dueDay = Math.round(Number(day));
  const ready = name.trim() && value !== null && dueDay >= 1 && dueDay <= 31;
  const choices = categories.filter((c) => c.kind === "expense" && (!c.archived_at || c.id === categoryId));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        onSave({
          id: bill?.id ?? crypto.randomUUID(),
          name: name.trim().slice(0, 60),
          amount: value!,
          due_day: dueDay,
          category_id: categoryId,
          active: true,
          ...paid,
        });
      }}
      className="flex flex-col gap-4"
    >
      <div>
        <h2 className="text-xl font-bold tracking-tight">{bill ? t("editBill") : t("addBill")}</h2>
        <p className="text-sm text-muted">{t("billHint")}</p>
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {t("billName")}
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={t("billPlaceholder")} maxLength={60} className={`${moneyField} font-normal`} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("amount")}
          <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="฿0" className={`${moneyField} font-normal`} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("dueDay")}
          <input type="number" min={1} max={31} value={day} onChange={(e) => setDay(e.target.value)} className={`${moneyField} font-normal`} />
        </label>
      </div>
      <div className="flex flex-col gap-1.5 text-sm font-medium">
        {t("category")}
        <div className="flex flex-wrap gap-1.5 font-normal">
          {choices.map((c) => {
            const on = c.id === categoryId;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                onClick={() => setCategoryId(on ? null : c.id)}
                className={`flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm ${on ? "border-ink bg-ink text-paper" : "border-line bg-card hover:bg-sage-tint"}`}
              >
                <span className={`h-2 w-2 rounded-full ${moneyBg[categoryColor(c)]}`} />
                {c.name}
              </button>
            );
          })}
        </div>
      </div>
      {showPaid && (
        <div className="flex flex-col gap-1.5 text-sm font-medium">
          {t("paidWith")}
          <PayPicker wallets={wallets} cards={cards} value={paid} onChange={setPaid} />
        </div>
      )}
      <div className="flex items-center gap-2 pt-1">
        {bill && (
          <button type="button" onClick={() => onDelete(bill.id)} className="rounded-full px-3 py-2.5 text-sm font-medium text-clay hover:bg-clay/10">
            {t("deleteBill")}
          </button>
        )}
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={onCancel} className="rounded-full px-4 py-2.5 font-medium text-ink-soft hover:text-ink">
            {t("cancel")}
          </button>
          <button type="submit" disabled={!ready} className="rounded-full bg-sage px-5 py-2.5 font-semibold text-white disabled:opacity-40 dark:text-paper">
            {t("save")}
          </button>
        </div>
      </div>
    </form>
  );
}
