"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { MONEY_COLORS, categoryColor, moneyBg, parseAmount, type MoneyCard } from "@/lib/money";
import { moneyField } from "./EntryForm";

/** Add or edit a credit card. */
export function CardForm({
  card,
  count,
  onSave,
  onCancel,
}: {
  card: MoneyCard | null;
  /** how many cards there are, to order and colour a new one */
  count: number;
  onSave: (c: MoneyCard) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("Money");
  const [name, setName] = useState(card?.name ?? "");
  const [color, setColor] = useState(card ? categoryColor(card) : MONEY_COLORS[(count + 2) % MONEY_COLORS.length]);
  const [limit, setLimit] = useState(card?.credit_limit ? String(card.credit_limit) : "");
  const [opening, setOpening] = useState(card?.opening_owed ? String(card.opening_owed) : "");
  const bad = (s: string) => s.trim() !== "" && Number(s.replace(/[,\s฿]/g, "")) !== 0 && parseAmount(s) === null;
  const ready = name.trim() && !bad(limit) && !bad(opening);

  const build = (archived_at: string | null): MoneyCard => ({
    id: card?.id ?? crypto.randomUUID(),
    name: name.trim().slice(0, 40),
    color,
    credit_limit: parseAmount(limit),
    opening_owed: parseAmount(opening) ?? 0,
    sort_order: card?.sort_order ?? count,
    archived_at,
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onSave(build(card?.archived_at ?? null));
      }}
      className="flex flex-col gap-4"
    >
      <div>
        <h2 className="text-xl font-bold tracking-tight">{card ? t("editCard") : t("addCard")}</h2>
        <p className="text-sm text-muted">{t("cardHint")}</p>
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {t("cardName")}
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={t("cardPlaceholder")} maxLength={40} className={`${moneyField} font-normal`} />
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
      <div className="grid grid-cols-2 items-end gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("openingOwed")}
          <input inputMode="decimal" value={opening} onChange={(e) => setOpening(e.target.value)} placeholder="฿0" className={`${moneyField} font-normal`} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("creditLimit")}
          <input inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder={t("optional")} className={`${moneyField} font-normal`} />
        </label>
      </div>
      <p className="-mt-2 text-xs text-muted">{t("openingHint")}</p>
      <div className="flex items-center gap-2 pt-1">
        {card && (
          <button
            type="button"
            title={t("removeCardHint")}
            onClick={() => onSave({ ...card, archived_at: new Date().toISOString() })}
            className="rounded-full px-3 py-2.5 text-sm font-medium text-clay hover:bg-clay/10"
          >
            {t("removeCard")}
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
