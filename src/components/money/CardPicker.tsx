import { categoryColor, moneyBg, type MoneyCard } from "@/lib/money";

/** Pick a credit card. With `noneLabel`, "no card" (your own money) is a choice too. */
export function CardPicker({
  cards,
  value,
  onChange,
  noneLabel,
}: {
  cards: MoneyCard[];
  value: string | null;
  onChange: (id: string | null) => void;
  noneLabel?: string;
}) {
  const chip = (on: boolean) =>
    `flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-normal ${
      on ? "border-ink bg-ink text-paper" : "border-line bg-card hover:bg-sage-tint"
    }`;
  return (
    <div className="flex flex-wrap gap-1.5">
      {noneLabel && (
        <button type="button" aria-pressed={value === null} onClick={() => onChange(null)} className={chip(value === null)}>
          {noneLabel}
        </button>
      )}
      {cards
        .filter((c) => !c.archived_at || c.id === value)
        .map((c) => (
          <button key={c.id} type="button" aria-pressed={c.id === value} onClick={() => onChange(c.id)} className={chip(c.id === value)}>
            <span className={`h-2 w-3 rounded-[2px] ${moneyBg[categoryColor(c)]}`} />
            {c.name}
          </button>
        ))}
    </div>
  );
}
