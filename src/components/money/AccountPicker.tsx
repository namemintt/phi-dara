import { categoryColor, moneyBg } from "@/lib/money";

type Account = { id: string; name: string; color: string | null; archived_at: string | null };

/** The ones still in use, plus the one already picked. */
export const accountChips = <T extends Account>(list: T[], value: string | null) => list.filter((a) => !a.archived_at || a.id === value);

/** One choice: a wallet (round dot), a card (card shape) or, with children, neither. */
export function AccountChip({
  account,
  card,
  on,
  onClick,
  children,
}: {
  account?: Account;
  card?: boolean;
  on: boolean;
  onClick: () => void;
  children?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-normal ${
        on ? "border-ink bg-ink text-paper" : "border-line bg-card hover:bg-sage-tint"
      }`}
    >
      {account && <span className={`h-2 ${card ? "w-3 rounded-[2px]" : "w-2 rounded-full"} ${moneyBg[categoryColor(account)]}`} />}
      {account?.name ?? children}
    </button>
  );
}

/** Pick one card or wallet. With `noneLabel`, neither is a choice too. */
export function AccountPicker({
  accounts,
  card,
  value,
  onChange,
  noneLabel,
}: {
  accounts: Account[];
  card?: boolean;
  value: string | null;
  onChange: (id: string | null) => void;
  noneLabel?: string;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {accountChips(accounts, value).map((a) => (
        <AccountChip key={a.id} account={a} card={card} on={a.id === value} onClick={() => onChange(a.id)} />
      ))}
      {noneLabel && (
        <AccountChip on={value === null} onClick={() => onChange(null)}>
          {noneLabel}
        </AccountChip>
      )}
    </div>
  );
}
