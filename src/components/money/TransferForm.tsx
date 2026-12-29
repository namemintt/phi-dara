"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { DateKey } from "@/lib/dates";
import { defaultWallet, formatBaht, parseAmount, type MoneyCard, type MoneyTransfer, type MoneyWallet, type TransferDirection } from "@/lib/money";
import { AccountPicker } from "./AccountPicker";
import { moneyField } from "./EntryForm";

/** Move money between wallets, from a card to your own money, or pay a card. */
export function TransferForm({
  wallets,
  cards,
  owed,
  transfer,
  initial,
  defaultDate,
  onSave,
  onDelete,
  onCancel,
}: {
  wallets: MoneyWallet[];
  cards: MoneyCard[];
  owed: Map<string, number>;
  transfer?: MoneyTransfer;
  initial: { direction: TransferDirection; cardId?: string; walletId?: string };
  defaultDate: DateKey;
  onSave: (t: MoneyTransfer) => void;
  onDelete?: () => void;
  onCancel: () => void;
}) {
  const t = useTranslations("Money");
  const [direction, setDirection] = useState<TransferDirection>(transfer?.direction ?? initial.direction);
  const openWallets = wallets.filter((w) => !w.archived_at);
  const openCards = cards.filter((c) => !c.archived_at);
  const [cardId, setCardId] = useState<string | null>(transfer?.card_id ?? initial.cardId ?? openCards[0]?.id ?? null);
  const [walletId, setWalletId] = useState<string | null>(transfer ? transfer.wallet_id : (initial.walletId ?? defaultWallet(wallets)));
  const [toWalletId, setToWalletId] = useState<string | null>(
    transfer?.to_wallet_id ?? openWallets.find((w) => w.id !== (initial.walletId ?? defaultWallet(wallets)))?.id ?? null,
  );
  const [amount, setAmount] = useState(transfer ? String(transfer.amount) : "");
  const [date, setDate] = useState<DateKey>(transfer?.date ?? defaultDate);
  const [note, setNote] = useState(transfer?.note ?? "");
  const value = parseAmount(amount);
  const between = direction === "between";
  const directions = (["between", "from_card", "to_card"] as const).filter(
    (d) => d === transfer?.direction || (d === "between" ? openWallets.length > 1 : openCards.length > 0),
  );
  const sides = between ? walletId && toWalletId && walletId !== toWalletId : cardId;
  const ready = value !== null && date && sides;
  const due = (cardId && owed.get(cardId)) || 0;
  const showWallet = openWallets.length > 0 || Boolean(walletId);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        onSave({
          id: transfer?.id ?? crypto.randomUUID(),
          card_id: between ? null : cardId,
          wallet_id: walletId,
          to_wallet_id: between ? toWalletId : null,
          direction,
          amount: value!,
          date,
          note: note.trim().slice(0, 200) || null,
        });
      }}
      className="flex flex-col gap-4"
    >
      <h2 className="text-xl font-bold tracking-tight">{transfer ? t("editTransfer") : t("transferTitle")}</h2>
      <div role="tablist" className="flex flex-wrap self-start rounded-[20px] bg-paper p-0.5">
        {directions.map((d) => (
          <button
            key={d}
            type="button"
            role="tab"
            aria-selected={direction === d}
            onClick={() => setDirection(d)}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${direction === d ? "bg-ink text-paper" : "text-muted hover:text-ink"}`}
          >
            {t(d === "between" ? "betweenWallets" : d === "from_card" ? "fromCard" : "payCard")}
          </button>
        ))}
      </div>
      <p className="-mt-1 text-sm text-muted">{t(between ? "betweenHint" : direction === "from_card" ? "fromCardHint" : "payCardHint")}</p>
      {!between && (
        <div className="flex flex-col gap-1.5 text-sm font-medium">
          {t("card")}
          <AccountPicker card accounts={cards} value={cardId} onChange={setCardId} />
        </div>
      )}
      {(between || showWallet) && (
        <div className="flex flex-col gap-1.5 text-sm font-medium">
          {t(direction === "from_card" ? "intoWallet" : "fromWallet")}
          <AccountPicker accounts={wallets} value={walletId} onChange={setWalletId} noneLabel={between ? undefined : t("noWallet")} />
        </div>
      )}
      {between && (
        <div className="flex flex-col gap-1.5 text-sm font-medium">
          {t("intoWallet")}
          <AccountPicker accounts={wallets.filter((w) => w.id !== walletId)} value={toWalletId} onChange={setToWalletId} />
        </div>
      )}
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
