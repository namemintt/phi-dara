"use client";

import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
import { useProfile } from "@/components/ProfileProvider";
import { ErrorNote } from "@/components/tasks/DateNav";
import { BillForm } from "@/components/money/BillForm";
import { BudgetsForm } from "@/components/money/BudgetsForm";
import { CardForm } from "@/components/money/CardForm";
import { EntryForm } from "@/components/money/EntryForm";
import { Ring } from "@/components/money/Ring";
import { TransferForm } from "@/components/money/TransferForm";
import { useAccounts, type AccountsApi } from "@/components/money/useAccounts";
import { WalletForm } from "@/components/money/WalletForm";
import { useMoney, type MoneyApi } from "@/components/money/useMoney";
import { Modal } from "@/components/top/Modal";
import { addDays, formatDate, startOfWeek, type DateKey } from "@/lib/dates";
import {
  biggestChange,
  billsInPeriod,
  buckets,
  categoryColor,
  formatBaht,
  formatShort,
  inPeriod,
  monthPeriod,
  moneyBg,
  periodLabel,
  shiftMonth,
  spentByCategory,
  totals,
  type MoneyBill,
  type MoneyCard,
  type MoneyEntry,
  type MoneyTransfer,
  type MoneyWallet,
  type Period,
  type TransferDirection,
} from "@/lib/money";
import { useToday } from "@/lib/useToday";

type OpenTransfer = { direction: TransferDirection; cardId?: string; walletId?: string; transfer?: MoneyTransfer };

const card = "rounded-[24px] border border-line bg-card p-5";
const smallBtn = "h-8 rounded-full border border-line bg-card px-3 text-sm font-medium hover:bg-sage-tint";

export function MoneyView() {
  const today = useToday();
  if (!today) return <div className="h-96" aria-hidden />;
  return <MoneyScreen today={today} />;
}

function MoneyScreen({ today }: { today: DateKey }) {
  const t = useTranslations("Money");
  const settings = useProfile()?.money_settings ?? {};
  const startDay = settings.monthStartDay ?? 1;
  const [mode, setMode] = useState<"month" | "week">("month");
  const [anchor, setAnchor] = useState<DateKey>(today);

  const month = monthPeriod(anchor, startDay);
  const week: Period = { start: startOfWeek(anchor), end: addDays(startOfWeek(anchor), 6) };
  const view = mode === "month" ? month : week;
  const prev = mode === "month" ? shiftMonth(month, -1, startDay) : { start: addDays(week.start, -7), end: addDays(week.end, -7) };
  const from = [prev.start, month.start, view.start].sort()[0];
  const to = [month.end, view.end].sort()[1];

  const money = useMoney(from, to, { seed: true });
  const accounts = useAccounts(from, to);
  const [editing, setEditing] = useState<MoneyEntry | null>(null);
  const [bill, setBill] = useState<MoneyBill | "new" | null>(null);
  const [walletForm, setWalletForm] = useState<MoneyWallet | "new" | null>(null);
  const [cardForm, setCardForm] = useState<MoneyCard | "new" | null>(null);
  const [transfer, setTransfer] = useState<OpenTransfer | null>(null);
  const [budgets, setBudgets] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);

  const inView = money.entries.filter((e) => inPeriod(e.date, view));
  const transfersInView = accounts.transfers.filter((x) => inPeriod(x.date, view));
  const before = money.entries.filter((e) => inPeriod(e.date, prev));

  function move(n: number) {
    setAnchor(mode === "month" ? shiftMonth(month, n, startDay).start : addDays(week.start, 7 * n));
  }
  const showsToday = inPeriod(today, view);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3 sm:gap-4">
        <h1 className="text-3xl font-bold tracking-tight">{t("title")}</h1>
        <div role="tablist" className="flex rounded-full border border-line bg-card p-0.5">
          {(["month", "week"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={mode === k}
              onClick={() => setMode(k)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                mode === k ? "bg-sage text-white dark:text-paper" : "text-muted hover:text-ink"
              }`}
            >
              {t(k)}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 sm:ml-auto">
          <button type="button" aria-label={t("previous")} onClick={() => move(-1)} className={`${smallBtn} w-8 px-0`}>
            ‹
          </button>
          <span className="min-w-[150px] text-center font-semibold">
            {mode === "month" ? periodLabel(month, startDay) : `${formatDate(week.start, { month: "short", day: "numeric" })} – ${formatDate(week.end, { month: "short", day: "numeric" })}`}
          </span>
          <button type="button" aria-label={t("next")} onClick={() => move(1)} className={`${smallBtn} w-8 px-0`}>
            ›
          </button>
          {!showsToday && (
            <button type="button" onClick={() => setAnchor(today)} className={smallBtn}>
              {t("today")}
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            amountRef.current?.focus();
            amountRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
          }}
          className="h-10 rounded-full bg-sage px-5 text-sm font-semibold text-white dark:text-paper"
        >
          + {t("add")}
        </button>
      </div>

      {money.error && <ErrorNote message={money.error} onClose={money.clearError} />}
      {accounts.error && <ErrorNote message={accounts.error} onClose={accounts.clearError} />}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 [&>*]:min-w-0">
        <div className="flex flex-col gap-5">
          <Summary money={money} entries={inView} transfers={transfersInView} before={before} mode={mode} budget={settings.monthlyBudget ?? null} />
          <section className={card}>
            <h2 className="sr-only">{t("addTitle")}</h2>
            <EntryForm
              key={money.loaded ? "ready" : "loading"}
              categories={money.categories}
              cards={accounts.cards}
              wallets={accounts.wallets}
              defaultDate={showsToday ? today : view.start}
              amountRef={amountRef}
              onSave={(e) => money.addEntry(e)}
            />
          </section>
        </div>
        <div className="flex flex-col gap-5">
          <Wallets accounts={accounts} onEdit={setWalletForm} onTransfer={setTransfer} />
          <Cards cards={accounts} onEdit={setCardForm} onTransfer={setTransfer} />
          <Bills money={money} period={month} today={today} onEdit={setBill} />
          <WhereItWent money={money} entries={inView} mode={mode} onBudgets={() => setBudgets(true)} />
        </div>
        <div className="flex flex-col gap-5">
          <Chart entries={inView} period={view} mode={mode} today={today} />
          <Recent
            money={money}
            cards={accounts.cards}
            wallets={accounts.wallets}
            entries={inView}
            transfers={transfersInView}
            today={today}
            onEdit={setEditing}
            onEditTransfer={(x) => setTransfer({ direction: x.direction, transfer: x })}
          />
        </div>
      </div>

      <Modal open={editing !== null} onClose={() => setEditing(null)} label={t("editTitle")}>
        {editing && (
          <EntryForm
            categories={money.categories}
            cards={accounts.cards}
            wallets={accounts.wallets}
            entry={editing}
            defaultDate={editing.date}
            onSave={(e) => {
              money.updateEntry(editing.id, e);
              setEditing(null);
            }}
            onDelete={() => {
              money.removeEntry(editing.id);
              setEditing(null);
            }}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>
      <Modal open={bill !== null} onClose={() => setBill(null)} label={t("billTitle")}>
        {bill && (
          <BillForm
            bill={bill === "new" ? null : bill}
            categories={money.categories}
            wallets={accounts.wallets}
            cards={accounts.cards}
            onSave={(b) => {
              money.saveBill(b);
              setBill(null);
            }}
            onDelete={(id) => {
              money.removeBill(id);
              setBill(null);
            }}
            onCancel={() => setBill(null)}
          />
        )}
      </Modal>
      <Modal open={walletForm !== null} onClose={() => setWalletForm(null)} label={t("wallets")}>
        {walletForm && (
          <WalletForm
            wallet={walletForm === "new" ? null : walletForm}
            balance={walletForm === "new" ? 0 : (accounts.balances.get(walletForm.id) ?? walletForm.opening_balance)}
            count={accounts.wallets.length}
            onSave={(w) => {
              accounts.saveWallet(w);
              setWalletForm(null);
            }}
            onCancel={() => setWalletForm(null)}
          />
        )}
      </Modal>
      <Modal open={cardForm !== null} onClose={() => setCardForm(null)} label={t("cards")}>
        {cardForm && (
          <CardForm
            card={cardForm === "new" ? null : cardForm}
            count={accounts.cards.length}
            onSave={(c) => {
              accounts.saveCard(c);
              setCardForm(null);
            }}
            onCancel={() => setCardForm(null)}
          />
        )}
      </Modal>
      <Modal open={transfer !== null} onClose={() => setTransfer(null)} label={t("transferTitle")}>
        {transfer && (
          <TransferForm
            cards={accounts.cards}
            wallets={accounts.wallets}
            owed={accounts.owed}
            transfer={transfer.transfer}
            initial={transfer}
            defaultDate={showsToday ? today : view.start}
            onSave={(x) => {
              accounts.saveTransfer(x);
              setTransfer(null);
            }}
            onDelete={
              transfer.transfer
                ? () => {
                    accounts.removeTransfer(transfer.transfer!.id);
                    setTransfer(null);
                  }
                : undefined
            }
            onCancel={() => setTransfer(null)}
          />
        )}
      </Modal>
      <Modal open={budgets} onClose={() => setBudgets(false)} label={t("budgetsTitle")}>
        {budgets && <BudgetsForm money={money} onClose={() => setBudgets(false)} />}
      </Modal>
    </div>
  );
}

function Summary({
  money,
  entries,
  transfers,
  before,
  mode,
  budget,
}: {
  money: MoneyApi;
  entries: MoneyEntry[];
  transfers: MoneyTransfer[];
  before: MoneyEntry[];
  mode: "month" | "week";
  budget: number | null;
}) {
  const t = useTranslations("Money");
  const { income, spent, onCard, fromCard, toCard, left } = totals(entries, transfers);
  const usesCards = onCard > 0 || fromCard > 0 || toCard > 0;
  // The whole budget, or the categories' budgets added up.
  const categoryBudgets = money.categories
    .filter((c) => c.kind === "expense" && !c.archived_at)
    .reduce((s, c) => s + (c.monthly_budget ?? 0), 0);
  const total = mode === "month" ? budget || categoryBudgets || null : null;
  const base = total ?? (income > 0 ? income : null);
  const ratio = base ? spent / base : null;
  const change = mode === "month" ? biggestChange(entries, before, money.categories) : null;

  return (
    <section className={`${card} flex flex-wrap items-center gap-5`}>
      <Ring value={ratio} size={150}>
        <span className="text-[28px] font-bold leading-none">{ratio === null ? "–" : `${Math.round(ratio * 100)}%`}</span>
        <span className="mt-1 max-w-[110px] text-xs text-muted">
          {total ? t("ofBudget", { amount: formatBaht(total) }) : income > 0 ? t("ofIncome") : t("noBudget")}
        </span>
      </Ring>
      <div className="flex min-w-[170px] flex-1 flex-col gap-2">
        <Line label={t("income")} value={`+${formatBaht(income)}`} className="text-sage" />
        {usesCards ? (
          <>
            <Line label={t("spentOwn")} value={`-${formatBaht(spent - onCard)}`} />
            {fromCard > 0 && <Line label={t("movedFromCard")} value={`+${formatBaht(fromCard)}`} />}
            {toCard > 0 && <Line label={t("cardPayments")} value={`-${formatBaht(toCard)}`} />}
          </>
        ) : (
          <Line label={t("spent")} value={formatBaht(spent)} />
        )}
        <div className="flex items-baseline justify-between border-t border-line pt-2">
          <span className="font-semibold">{t(usesCards ? "leftOwn" : "left")}</span>
          <span className={`text-xl font-bold ${left < 0 ? "text-clay" : ""}`}>{formatBaht(left)}</span>
        </div>
        {onCard > 0 && <Line label={t("spentOnCard")} value={formatBaht(onCard)} />}
        {change && (
          <p className="mt-1 rounded-xl bg-paper px-3 py-2 text-xs text-muted">
            ✦{" "}
            {change.pct < 0
              ? t("noteLess", { name: change.name, pct: -change.pct })
              : t("noteMore", { name: change.name, pct: change.pct })}
          </p>
        )}
      </div>
    </section>
  );
}

function Line({ label, value, className = "" }: { label: string; value: string; className?: string }) {
  return (
    <div className="flex items-baseline justify-between">
      <span className="text-sm text-muted">{label}</span>
      <span className={`font-semibold ${className}`}>{value}</span>
    </div>
  );
}

/** Own money by where it sits: bank accounts, cash, … */
function Wallets({
  accounts,
  onEdit,
  onTransfer,
}: {
  accounts: AccountsApi;
  onEdit: (w: MoneyWallet | "new") => void;
  onTransfer: (x: OpenTransfer) => void;
}) {
  const t = useTranslations("Money");
  const list = accounts.wallets.filter((w) => !w.archived_at);
  const balance = (w: MoneyWallet) => accounts.balances.get(w.id) ?? w.opening_balance;
  const total = list.reduce((s, w) => s + balance(w), 0);

  return (
    <section className={card}>
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">{t("wallets")}</h2>
        {list.length > 1 && <span className="text-xs text-muted">{t("walletsTotal", { amount: formatBaht(total) })}</span>}
      </div>
      {list.length === 0 && <p className="py-2 text-sm text-muted">{t("noWallets")}</p>}
      <ul className="divide-y divide-line">
        {list.map((w) => (
          <li key={w.id}>
            <button type="button" onClick={() => onEdit(w)} className="flex min-h-[48px] w-full items-center gap-3 py-1.5 text-left">
              <span className={`h-6 w-6 shrink-0 rounded-full ${moneyBg[categoryColor(w)]}`} />
              <span className="min-w-0 flex-1 truncate">{w.name}</span>
              <span className={`font-semibold ${balance(w) < 0 ? "text-clay" : ""}`}>{formatBaht(balance(w))}</span>
            </button>
          </li>
        ))}
      </ul>
      {list.length > 1 && (
        <button type="button" onClick={() => onTransfer({ direction: "between" })} className={`${smallBtn} mt-1`}>
          ⇄ {t("betweenWallets")}
        </button>
      )}
      <button
        type="button"
        onClick={() => onEdit("new")}
        className="mt-3 h-9 w-full rounded-xl border border-dashed border-line text-sm font-medium text-sage hover:bg-sage-tint"
      >
        + {t("addWallet")}
      </button>
    </section>
  );
}

/** Each credit card with what it owes, kept apart from your own money. */
function Cards({
  cards,
  onEdit,
  onTransfer,
}: {
  cards: AccountsApi;
  onEdit: (c: MoneyCard | "new") => void;
  onTransfer: (x: OpenTransfer) => void;
}) {
  const t = useTranslations("Money");
  const list = cards.cards.filter((c) => !c.archived_at);
  const total = list.reduce((s, c) => s + (cards.owed.get(c.id) ?? 0), 0);

  return (
    <section className={card}>
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">{t("cards")}</h2>
        {list.length > 1 && <span className="text-xs text-muted">{t("owedTotal", { amount: formatBaht(total) })}</span>}
      </div>
      {list.length === 0 && <p className="py-2 text-sm text-muted">{t("noCards")}</p>}
      <ul className="divide-y divide-line">
        {list.map((c) => {
          const owed = cards.owed.get(c.id) ?? c.opening_owed;
          const used = c.credit_limit ? Math.min(100, Math.max(0, (owed / c.credit_limit) * 100)) : null;
          return (
            <li key={c.id} className="flex flex-col gap-2 py-3">
              <button type="button" onClick={() => onEdit(c)} className="flex items-center gap-3 text-left">
                <span className={`h-6 w-9 shrink-0 rounded-md ${moneyBg[categoryColor(c)]}`} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{c.name}</span>
                  {c.credit_limit !== null && (
                    <span className="block text-xs text-muted">{t("available", { amount: formatBaht(c.credit_limit - owed) })}</span>
                  )}
                </span>
                <span className="text-right">
                  <span className="block font-semibold">{formatBaht(Math.abs(owed))}</span>
                  <span className="block text-xs text-muted">{t(owed < 0 ? "inCredit" : "owed")}</span>
                </span>
              </button>
              {used !== null && (
                <div className="h-1.5 overflow-hidden rounded-full bg-sage-tint">
                  <div className={`h-full rounded-full ${used >= 90 ? "bg-clay" : moneyBg[categoryColor(c)]}`} style={{ width: `${used}%` }} />
                </div>
              )}
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={() => onTransfer({ cardId: c.id, direction: "from_card" })} className={smallBtn}>
                  {t("fromCard")}
                </button>
                <button type="button" onClick={() => onTransfer({ cardId: c.id, direction: "to_card" })} className={smallBtn}>
                  {t("payCard")}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={() => onEdit("new")}
        className="mt-2 h-9 w-full rounded-xl border border-dashed border-line text-sm font-medium text-sage hover:bg-sage-tint"
      >
        + {t("addCard")}
      </button>
    </section>
  );
}

function Bills({
  money,
  period,
  today,
  onEdit,
}: {
  money: MoneyApi;
  period: Period;
  today: DateKey;
  onEdit: (b: MoneyBill | "new") => void;
}) {
  const t = useTranslations("Money");
  const list = billsInPeriod(money.bills, money.entries, period);
  const toPay = list.filter((b) => !b.paid).reduce((s, b) => s + b.bill.amount, 0);

  return (
    <section className={card}>
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">{t("bills")}</h2>
        {toPay > 0 && <span className="text-xs text-muted">{t("toPay", { amount: formatBaht(toPay) })}</span>}
      </div>
      {list.length === 0 && <p className="py-2 text-sm text-muted">{t("noBills")}</p>}
      <ul className="divide-y divide-line">
        {list.map(({ bill, due, paid }) => {
          const late = !paid && due < today;
          const soon = !paid && !late && due <= addDays(today, 1);
          return (
            <li key={bill.id} className="flex min-h-[44px] items-center gap-3 py-1.5">
              <button type="button" onClick={() => onEdit(bill)} className="min-w-0 flex-1 text-left">
                <span className="block truncate">{bill.name}</span>
                <span className={`text-xs ${late || soon ? "font-semibold text-clay" : "text-muted"}`}>
                  {paid
                    ? t("paidOn", { date: formatDate(paid.date, { month: "short", day: "numeric" }) })
                    : late
                      ? t("overdue", { date: formatDate(due, { month: "short", day: "numeric" }) })
                      : due === today
                        ? t("dueToday")
                        : soon
                          ? t("dueTomorrow")
                          : t("dueOn", { date: formatDate(due, { month: "short", day: "numeric" }) })}
                </span>
              </button>
              <span className="font-semibold">{formatBaht(bill.amount)}</span>
              {paid ? (
                <button
                  type="button"
                  title={t("undoPaid")}
                  onClick={() => money.removeEntry(paid.id)}
                  className="h-7 rounded-full bg-sage-tint px-3 text-xs font-medium text-sage"
                >
                  ✓ {t("paid")}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    money.addEntry({
                      date: inPeriod(today, period) ? today : due,
                      kind: "expense",
                      amount: bill.amount,
                      category_id: bill.category_id,
                      note: bill.name,
                      bill_id: bill.id,
                      wallet_id: bill.wallet_id,
                      card_id: bill.card_id,
                    })
                  }
                  className="h-7 rounded-full border border-line px-3 text-xs font-medium hover:bg-sage-tint"
                >
                  {t("markPaid")}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={() => onEdit("new")}
        className="mt-3 h-9 w-full rounded-xl border border-dashed border-line text-sm font-medium text-sage hover:bg-sage-tint"
      >
        + {t("addBill")}
      </button>
    </section>
  );
}

function WhereItWent({
  money,
  entries,
  mode,
  onBudgets,
}: {
  money: MoneyApi;
  entries: MoneyEntry[];
  mode: "month" | "week";
  onBudgets: () => void;
}) {
  const t = useTranslations("Money");
  const spent = spentByCategory(entries);
  const rows = money.categories
    .filter((c) => c.kind === "expense" && (!c.archived_at || spent.has(c.id)))
    .map((c) => ({ c, spent: spent.get(c.id) ?? 0, budget: mode === "month" ? c.monthly_budget : null }))
    .filter((r) => r.spent > 0 || r.budget)
    .sort((a, b) => b.spent - a.spent);
  const none = spent.get("") ?? 0;
  const saved = spent.get("goal") ?? 0;
  const max = Math.max(1, ...rows.map((r) => r.budget ?? r.spent), ...rows.map((r) => r.spent), none);

  return (
    <section className={`${card} flex flex-col gap-3`}>
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">{t("whereItWent")}</h2>
        <button type="button" onClick={onBudgets} className={smallBtn}>
          {t("budgets")}
        </button>
      </div>
      {rows.length === 0 && none === 0 && saved === 0 && <p className="text-sm text-muted">{t("nothingSpent")}</p>}
      {rows.map(({ c, spent, budget }) => {
        const over = budget !== null && budget > 0 && spent > budget;
        const width = budget ? Math.min(100, (spent / budget) * 100) : (spent / max) * 100;
        return (
          <div key={c.id} className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <span className={`h-2 w-2 shrink-0 rounded-full ${moneyBg[categoryColor(c)]}`} />
                <span className="truncate">{c.name}</span>
              </span>
              <span className={over ? "font-semibold text-clay" : ""}>
                {formatBaht(spent)}
                {budget ? <span className="text-xs font-normal text-muted"> / {formatBaht(budget)}</span> : null}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-sage-tint">
              <div className={`h-full rounded-full ${over ? "bg-clay" : moneyBg[categoryColor(c)]}`} style={{ width: `${width}%` }} />
            </div>
          </div>
        );
      })}
      {saved > 0 && (
        <div className="flex justify-between text-sm text-muted">
          <span>{t("savedToGoals")}</span>
          <span>{formatBaht(saved)}</span>
        </div>
      )}
      {none > 0 && (
        <div className="flex justify-between text-sm text-muted">
          <span>{t("noCategory")}</span>
          <span>{formatBaht(none)}</span>
        </div>
      )}
    </section>
  );
}

function Chart({ entries, period, mode, today }: { entries: MoneyEntry[]; period: Period; mode: "month" | "week"; today: DateKey }) {
  const t = useTranslations("Money");
  const bars = buckets(entries, period, mode === "month" ? "week" : "day");
  const max = Math.max(1, ...bars.map((b) => b.spent));
  const used = bars.filter((b) => b.start <= today);
  const avg = used.length ? used.reduce((s, b) => s + b.spent, 0) / used.length : 0;
  const label = (b: (typeof bars)[number]) =>
    mode === "week"
      ? formatDate(b.start, { weekday: "short" })
      : `${formatDate(b.start, { day: "numeric" })}–${formatDate(b.end, { day: "numeric" })}`;

  return (
    <section className={`${card} flex flex-col`}>
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">{mode === "month" ? t("byWeek") : t("byDay")}</h2>
        {avg > 0 && <span className="text-xs text-muted">{t("average", { amount: `฿${formatShort(avg)}` })}</span>}
      </div>
      <div className="mt-3 flex h-40 items-end gap-2" role="img" aria-label={t("chartLabel")}>
        {bars.map((b) => {
          const now = today >= b.start && today <= b.end;
          return (
            <div key={b.start} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <span className="text-[11px] text-muted">{b.spent > 0 ? formatShort(b.spent) : ""}</span>
              <span
                className={`w-full max-w-8 rounded-md ${now ? "bg-sage" : b.spent > 0 ? "bg-sage/45" : "bg-sage-tint"}`}
                style={{ height: `${Math.max(4, (b.spent / max) * 110)}px` }}
              />
              <span className={`whitespace-nowrap text-[11px] ${now ? "font-semibold text-ink" : "text-muted"}`}>{label(b)}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Recent({
  money,
  cards,
  wallets,
  entries,
  transfers,
  today,
  onEdit,
  onEditTransfer,
}: {
  money: MoneyApi;
  cards: MoneyCard[];
  wallets: MoneyWallet[];
  entries: MoneyEntry[];
  transfers: MoneyTransfer[];
  today: DateKey;
  onEdit: (e: MoneyEntry) => void;
  onEditTransfer: (x: MoneyTransfer) => void;
}) {
  const t = useTranslations("Money");
  const [all, setAll] = useState(false);
  const rows = [
    ...transfers.map((transfer) => ({ date: transfer.date, transfer, entry: null })),
    ...entries.map((entry) => ({ date: entry.date, entry, transfer: null })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const shown = all ? rows : rows.slice(0, 8);
  const names = new Map([...cards, ...wallets].map((a) => [a.id, a.name]));
  const nameOf = (id: string | null | undefined) => (id ? names.get(id) : undefined);
  /** "SCB → KTC": where the money went from and to */
  const route = (x: MoneyTransfer) =>
    (x.direction === "from_card" ? [x.card_id, x.wallet_id] : x.direction === "to_card" ? [x.wallet_id, x.card_id] : [x.wallet_id, x.to_wallet_id])
      .map(nameOf)
      .filter(Boolean)
      .join(" → ");
  const cats = useMemo(() => new Map(money.categories.map((c) => [c.id, c])), [money.categories]);
  const day = (d: DateKey) =>
    d === today ? t("todayShort") : d === addDays(today, -1) ? t("yesterday") : formatDate(d, { month: "short", day: "numeric" });

  return (
    <section className={card}>
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">{t("recent")}</h2>
        {rows.length > 8 && (
          <button type="button" onClick={() => setAll(!all)} className="text-sm font-medium text-sage underline">
            {all ? t("showLess") : t("showAll", { count: rows.length })}
          </button>
        )}
      </div>
      {rows.length === 0 && <p className="py-2 text-sm text-muted">{t("noEntries")}</p>}
      <ul className="mt-1 divide-y divide-line">
        {shown.map(({ entry: e, transfer: x }) => {
          if (x) {
            const label = t(x.direction === "between" ? "movedBetween" : x.direction === "from_card" ? "movedFromCard" : "cardPayments");
            return (
              <li key={x.id}>
                <button type="button" onClick={() => onEditTransfer(x)} className="flex min-h-[48px] w-full items-center gap-3 py-1.5 text-left">
                  <span className="w-16 shrink-0 text-xs text-muted">{day(x.date)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px]">{x.note || label}</span>
                    <span className="block truncate text-xs text-muted">
                      ⇄ {x.note ? `${label} · ` : ""}
                      {route(x)}
                    </span>
                  </span>
                  <span className="font-semibold text-muted">{formatBaht(x.amount)}</span>
                </button>
              </li>
            );
          }
          const c = e.category_id ? cats.get(e.category_id) : undefined;
          return (
            <li key={e.id}>
              <button type="button" onClick={() => onEdit(e)} className="flex min-h-[48px] w-full items-center gap-3 py-1.5 text-left">
                <span className="w-16 shrink-0 text-xs text-muted">{day(e.date)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px]">{e.note || c?.name || t(e.kind)}</span>
                  <span className="flex items-center gap-1.5 text-xs text-muted">
                    {c && <span className={`h-1.5 w-1.5 rounded-full ${moneyBg[categoryColor(c)]}`} />}
                    {[nameOf(e.card_id ?? e.wallet_id), e.note ? (c?.name ?? t("noCategory")) : e.kind === "income" ? t("income") : ""]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                <span className={`font-semibold ${e.kind === "income" ? "text-sage" : ""}`}>
                  {e.kind === "income" ? "+" : "-"}
                  {formatBaht(e.amount)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
