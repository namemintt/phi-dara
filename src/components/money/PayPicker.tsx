"use client";

import { useTranslations } from "next-intl";
import type { MoneyCard, MoneyWallet, PaidWith } from "@/lib/money";
import { AccountChip, accountChips } from "./AccountPicker";

/** What something is paid with (or received in): a wallet, a card, or neither. */
export function PayPicker({
  wallets,
  cards,
  value,
  onChange,
}: {
  wallets: MoneyWallet[];
  /** leave out where cards don't apply, such as income */
  cards?: MoneyCard[];
  value: PaidWith;
  onChange: (v: PaidWith) => void;
}) {
  const t = useTranslations("Money");
  const none = !value.wallet_id && !value.card_id;
  return (
    <div className="flex flex-wrap gap-1.5">
      {accountChips(wallets, value.wallet_id).map((w) => (
        <AccountChip key={w.id} account={w} on={w.id === value.wallet_id} onClick={() => onChange({ wallet_id: w.id, card_id: null })} />
      ))}
      {accountChips(cards ?? [], value.card_id).map((c) => (
        <AccountChip key={c.id} account={c} card on={c.id === value.card_id} onClick={() => onChange({ wallet_id: null, card_id: c.id })} />
      ))}
      <AccountChip on={none} onClick={() => onChange({ wallet_id: null, card_id: null })}>
        {t(wallets.some((w) => !w.archived_at) ? "noWallet" : "myMoney")}
      </AccountChip>
    </div>
  );
}
