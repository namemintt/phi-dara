"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { MONEY_COLORS, categoryColor, moneyBg, parseBalance, type MoneyWallet } from "@/lib/money";
import { moneyField } from "./EntryForm";

/** Add a wallet, or rename it and correct its balance. */
export function WalletForm({
  wallet,
  balance,
  count,
  onSave,
  onCancel,
}: {
  wallet: MoneyWallet | null;
  /** what it holds now */
  balance: number;
  /** how many wallets there are, to order and colour a new one */
  count: number;
  onSave: (w: MoneyWallet) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("Money");
  const [name, setName] = useState(wallet?.name ?? "");
  const [color, setColor] = useState(wallet ? categoryColor(wallet) : MONEY_COLORS[(count + 1) % MONEY_COLORS.length]);
  const [now, setNow] = useState(wallet ? String(balance) : "");
  const typed = parseBalance(now);
  const ready = name.trim() && typed !== null;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        onSave({
          id: wallet?.id ?? crypto.randomUUID(),
          name: name.trim().slice(0, 40),
          color,
          // Correcting the balance shifts where it started, so no entry is needed.
          opening_balance: Math.round(((wallet?.opening_balance ?? 0) + typed! - balance) * 100) / 100,
          sort_order: wallet?.sort_order ?? count,
          archived_at: wallet?.archived_at ?? null,
        });
      }}
      className="flex flex-col gap-4"
    >
      <div>
        <h2 className="text-xl font-bold tracking-tight">{wallet ? t("editWallet") : t("addWallet")}</h2>
        <p className="text-sm text-muted">{t("walletHint")}</p>
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {t("walletName")}
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={t("walletPlaceholder")} maxLength={40} className={`${moneyField} font-normal`} />
      </label>
      <div className="flex gap-2">
        {MONEY_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={c}
            aria-pressed={c === color}
            onClick={() => setColor(c)}
            className={`h-7 w-7 rounded-full ${moneyBg[c]} ${c === color ? "ring-2 ring-ink ring-offset-2 ring-offset-card" : ""}`}
          />
        ))}
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {t("balanceNow")}
        <input inputMode="decimal" value={now} onChange={(e) => setNow(e.target.value)} placeholder="฿0" className={`${moneyField} font-normal`} />
      </label>
      <p className="-mt-2 text-xs text-muted">{t(wallet ? "balanceEditHint" : "balanceNewHint")}</p>
      <div className="flex items-center gap-2 pt-1">
        {wallet && (
          <button
            type="button"
            title={t("removeWalletHint")}
            onClick={() => onSave({ ...wallet, archived_at: new Date().toISOString() })}
            className="rounded-full px-3 py-2.5 text-sm font-medium text-clay hover:bg-clay/10"
          >
            {t("removeWallet")}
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
