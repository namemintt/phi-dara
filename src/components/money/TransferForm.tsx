"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { DateKey } from "@/lib/dates";
import { formatBaht, parseAmount, type MoneyCard, type MoneyTransfer, type TransferDirection } from "@/lib/money";
import { CardPicker } from "./CardPicker";
import { moneyField } from "./EntryForm";

/** Move money from a card to your own money, or pay the card. */
export function TransferForm({
  cards,
  owed,
  transfer,
  initial,
  defaultDate,
  onSave,
  onDelete,
  onCancel,
}: {
  cards: MoneyCard[];
  owed: Map<string, number>;
  transfer?: MoneyTransfer;
  initial: { cardId: string; direction: TransferDirection };
  defaultDate: DateKey;
  onSave: (t: MoneyTransfer) => void;
  onDelete?: () => void;
  onCancel: () => void;
}) {
  const t = useTranslations("Money");
  const [direction, setDirection] = useState<TransferDirection>(transfer?.direction ?? initial.direction);
  const [cardId, setCardId] = useState(transfer?.card_id ?? initial.cardId);
  const [amount, setAmount] = useState(transfer ? String(transfer.amount) : "");
  const [date, setDate] = useState<DateKey>(transfer?.date ?? defaultDate);
  const [note, setNote] = useState(transfer?.note ?? "");
  const value = parseAmount(amount);
  const ready = value !== null && date;
  const due = owed.get(cardId) ?? 0;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        onSave({
          id: transfer?.id ?? crypto.randomUUID(),
          card_id: cardId,
          direction,
          amount: value!,
          date,
          note: note.trim().slice(0, 200) || null,
        });
      }}
      className="flex flex-col gap-4"
    >
      <h2 className="text-xl font-bold tracking-tight">{transfer ? t("editTransfer") : t("transferTitle")}</h2>
      <div role="tablist" className="flex self-start rounded-full bg-paper p-0.5">
        {(["from_card", "to_card"] as const).map((d) => (
          <button
            key={d}
            type="button"
            role="tab"
            aria-selected={direction === d}
            onClick={() => setDirection(d)}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${direction === d ? "bg-ink text-paper" : "text-muted hover:text-ink"}`}
          >
            {t(d === "from_card" ? "fromCard" : "payCard")}
          </button>
        ))}
      </div>
      <p className="-mt-1 text-sm text-muted">{t(direction === "from_card" ? "fromCardHint" : "payCardHint")}</p>
      <div className="flex flex-col gap-1.5 text-sm font-medium">
        {t("card")}
        <CardPicker cards={cards} value={cardId} onChange={(id) => id && setCardId(id)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("amount")}
          <input autoFocus inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="฿0" className={`${moneyField} font-semibold`} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("date")}
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${moneyField} font-normal`} />
        </label>
      </div>
      {!transfer && direction === "to_card" && due > 0 && (
        <button type="button" onClick={() => setAmount(String(due))} className="-mt-1 self-start text-sm font-medium text-sage underline">
          {t("payAll", { amount: formatBaht(due) })}
        </button>
      )}
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("transferNote")} aria-label={t("transferNote")} maxLength={200} className={moneyField} />
      <div className="flex items-center gap-2 pt-1">
        {onDelete && (
          <button type="button" onClick={onDelete} className="rounded-full px-3 py-2.5 text-sm font-medium text-clay hover:bg-clay/10">
            {t("delete")}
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
