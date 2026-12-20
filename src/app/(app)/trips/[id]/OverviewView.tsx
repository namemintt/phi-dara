"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { Check } from "@/components/Check";
import { BedIcon, LinkIcon, PlaneIcon, TicketIcon, TrainIcon } from "@/components/icons";
import { Modal } from "@/components/top/Modal";
import { BookingForm, emptyBooking } from "@/components/trips/BookingForm";
import { useTrip, type TripApi } from "@/components/trips/TripProvider";
import { useBudget, type BudgetApi } from "@/components/trips/useBudget";
import { bookingCategory, bookingShares, type BookingSplit, type TripExpense } from "@/lib/tripBudget";
import { useToday } from "@/lib/useToday";
import { card, field, ghostBtn, money } from "@/components/trips/parts";
import { formatDate, toKey } from "@/lib/dates";
import { bookingsTotal, cleanUrl, nightsWithoutStay, type BookingKind, type TripBooking } from "@/lib/trips";

export function OverviewView() {
  const api = useTrip();
  const [editing, setEditing] = useState<TripBooking | null>(null);
  const t = useTranslations("Trips");
  const add = (kind: BookingKind) => setEditing(emptyBooking(api.id, kind, api.trip!.start_date));
  const list = api.bookings.rows;
  const isNew = editing && !list.some((b) => b.id === editing.id);
  const today = useToday();
  // Splitting needs Budget & split: the owner, or everyone while it's shown to them.
  const canSplit = api.role === "owner" || Boolean(api.trip?.show_budget);
  const budget = useBudget();
  const linkedTo = (bookingId: string) => {
    const expense = budget.expenses.find((e) => e.booking_id === bookingId);
    return expense ? { expense, shares: budget.shares.filter((s) => s.expense_id === expense.id) } : null;
  };

  const saveBooking = async (b: TripBooking, split: BookingSplit | null | undefined) => {
    setEditing(null);
    const ok = await api.bookings.save(b);
    if (!ok || split === undefined) return;
    const linked = linkedTo(b.id)?.expense ?? null;
    if (split === null || !b.price) {
      if (linked) await budget.removeExpense(linked);
      return;
    }
    const r = bookingShares(b.price, split);
    if (!r.ok) return;
    const expense: TripExpense = {
      id: linked?.id ?? crypto.randomUUID(),
      trip_id: api.id,
      title: b.title,
      amount: r.total,
      category: bookingCategory(b.kind),
      date: b.start_date ?? api.trip?.start_date ?? today ?? toKey(new Date()),
      paid_by: split.paidBy,
      split_mode: split.how === "amount" ? "amount" : split.people.length === api.members.length ? "equal" : "some",
      slip_path: linked?.slip_path ?? null,
      booking_id: b.id,
    };
    await budget.saveExpense(expense, r.shares, budget.inMoney.has(expense.id));
  };

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 xl:grid-cols-[1.2fr_1fr_0.85fr] [&>*]:min-w-0">
      <div className="flex flex-col gap-4">
        <Bookings title={t("flights")} kinds={["flight"]} addKind="flight" onAdd={add} onOpen={setEditing} budget={budget} />
        <Bookings title={t("stays")} kinds={["stay"]} addKind="stay" onAdd={add} onOpen={setEditing} budget={budget} footer={<StayCoverage />} />
      </div>
      <div className="flex flex-col gap-4">
        <Bookings title={t("otherBookings")} kinds={["transport", "activity", "other"]} addKind="activity" onAdd={add} onOpen={setEditing} budget={budget} />
      </div>
      <div className="flex flex-col gap-4 lg:col-span-2 xl:col-span-1">
        <CostCard />
        <Todos />
        <Links />
      </div>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} label={t("booking")}>
        {editing && (
          <>
            <h2 className="mb-4 text-lg font-semibold">{isNew ? t("addBooking") : t("editBooking")}</h2>
            <BookingForm
              key={editing.id}
              initial={editing}
              onSave={saveBooking}
              split={canSplit && api.members.length > 0 ? { members: api.members, myMemberId: budget.myMember?.id ?? null, linked: linkedTo(editing.id) } : undefined}
              onDelete={
                isNew
                  ? undefined
                  : () => {
                      api.bookings.remove(editing.id);
                      setEditing(null);
                    }
              }
            />
          </>
        )}
      </Modal>
    </div>
  );
}

function KindIcon({ kind }: { kind: BookingKind }) {
  const Icon = kind === "flight" ? PlaneIcon : kind === "stay" ? BedIcon : kind === "transport" ? TrainIcon : TicketIcon;
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sage-tint text-sage">
      <Icon size={17} />
    </span>
  );
}

function when(b: TripBooking) {
  const d = (k: string) => formatDate(k, { weekday: "short", month: "short", day: "numeric" });
  const parts: string[] = [];
  if (b.start_date) parts.push(d(b.start_date) + (b.start_time ? ` ${b.start_time}` : ""));
  if (b.end_date && (b.end_date !== b.start_date || b.end_time)) {
    parts.push((b.end_date !== b.start_date ? d(b.end_date) : "") + (b.end_time ? ` ${b.end_time}` : ""));
  }
  return parts.join(" → ");
}

function Bookings({
  title,
  kinds,
  addKind,
  onAdd,
  onOpen,
  footer,
  budget,
}: {
  title: string;
  kinds: BookingKind[];
  addKind: BookingKind;
  onAdd: (k: BookingKind) => void;
  onOpen: (b: TripBooking) => void;
  footer?: React.ReactNode;
  budget: BudgetApi;
}) {
  const t = useTranslations("Trips");
  const ts = useTranslations("Trips.split");
  const api = useTrip();
  const nameOf = (memberId: string) => {
    const m = api.members.find((x) => x.id === memberId);
    if (!m) return "";
    return m.user_id && m.user_id === api.me ? ts("you") : (m.display_name ?? m.email.split("@")[0]);
  };
  /** "Split 3 ways · ฿778 each" or "Jane paid · 4 tickets" for a booking split with the trip. */
  const splitNote = (b: TripBooking) => {
    const e = budget.expenses.find((x) => x.booking_id === b.id);
    if (!e) return null;
    const s = budget.shares.filter((x) => x.expense_id === e.id && x.amount > 0);
    if (!s.length) return null;
    if (b.per_person && e.split_mode !== "amount") return ts("chipTickets", { name: nameOf(e.paid_by), count: s.length });
    if (e.split_mode === "amount") return ts("chipByAmount", { name: nameOf(e.paid_by), count: s.length });
    return ts("chipEqual", { count: s.length, amount: money(Math.round(e.amount / s.length)) });
  };
  const list = api.bookings.rows
    .filter((b) => kinds.includes(b.kind))
    .sort((a, b) => (a.start_date ?? "9").localeCompare(b.start_date ?? "9") || (a.start_time ?? "").localeCompare(b.start_time ?? "") || a.sort_order - b.sort_order);
  const toBook = list.filter((b) => b.status === "to_book").length;

  return (
    <section className={`${card} flex flex-col p-5`}>
      <div className="flex items-center gap-2">
        <h2 className="font-semibold">{title}</h2>
        {toBook > 0 && <span className="text-xs text-muted">{t("toBookCount", { count: toBook })}</span>}
        {api.canEdit && (
          <button type="button" onClick={() => onAdd(addKind)} className={`${ghostBtn} ml-auto h-8 px-3`}>
            + {t("add")}
          </button>
        )}
      </div>
      {list.length === 0 ? (
        <p className="pt-3 text-sm text-muted">{t(`empty.${addKind}`)}</p>
      ) : (
        <ul className="mt-1 flex flex-col">
          {list.map((b) => (
            <li key={b.id} className="border-b border-line last:border-0">
              <button
                type="button"
                disabled={!api.canEdit}
                onClick={() => onOpen(b)}
                className="flex w-full items-center gap-3 py-3 text-left disabled:cursor-default"
              >
                <KindIcon kind={b.kind} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-medium leading-snug">{b.title}</span>
                  <span className="text-xs text-muted">{[when(b), b.details, b.ref && `${t("ref")} ${b.ref}`].filter(Boolean).join(" · ")}</span>
                  {splitNote(b) && <span className="mt-1 w-fit rounded-full bg-sage-tint px-2 py-px text-[11px] font-semibold text-sage">{splitNote(b)}</span>}
                </span>
                {b.price !== null && (
                  <span className="whitespace-nowrap text-sm font-semibold">
                    {money(b.price)}
                    {b.per_person && <span className="text-[11px] font-normal text-muted"> /{t("pp")}</span>}
                  </span>
                )}
                <span
                  className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    b.status === "booked" ? "bg-sage-tint text-sage" : "bg-clay/15 text-clay"
                  }`}
                >
                  {b.status === "booked" ? t("booked") : t("toBook")}
                </span>
              </button>
              {b.link && (
                <a href={b.link} target="_blank" rel="noreferrer" className="-mt-2 mb-2 ml-12 inline-block text-xs text-sage underline">
                  {t("openLink")}
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
      {footer}
    </section>
  );
}

function StayCoverage() {
  const t = useTranslations("Trips");
  const api = useTrip();
  const trip = api.trip!;
  if (!trip.start_date || trip.start_date === trip.end_date) return null;
  const stays = api.bookings.rows.filter((b) => b.kind === "stay");
  if (!stays.length) return null;
  const gaps = nightsWithoutStay(trip, api.bookings.rows);
  return (
    <p className={`pt-3 text-xs ${gaps.length ? "text-clay" : "text-muted"}`}>
      {gaps.length
        ? t("nightsUncovered", {
            count: gaps.length,
            dates: gaps.map((d) => formatDate(d, { month: "short", day: "numeric" })).join(", "),
          })
        : t("nightsCovered")}
    </p>
  );
}

function CostCard() {
  const t = useTranslations("Trips");
  const api = useTrip();
  const people = Math.max(1, api.members.length);
  const priced = api.bookings.rows.filter((b) => b.price !== null);
  if (!priced.length) return null;
  const total = bookingsTotal(api.bookings.rows, people);
  const booked = bookingsTotal(api.bookings.rows.filter((b) => b.status === "booked"), people);
  return (
    <section className={`${card} flex flex-col gap-1.5 p-5`}>
      <h2 className="mb-1 font-semibold">{t("bookingsCost")}</h2>
      <Line label={t("total")} value={money(total)} />
      <Line label={t("perPersonAvg", { count: people })} value={money(total / people)} />
      <Line label={t("bookedSoFar")} value={money(booked)} />
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-sage-tint">
        <div className="h-full rounded-full bg-sage" style={{ width: `${total ? (booked / total) * 100 : 0}%` }} />
      </div>
      {(api.role === "owner" || api.trip?.show_budget) && (
        <Link href={`/trips/${api.id}/budget`} className="mt-1 text-xs font-medium text-sage">
          {t("splitComing")} ›
        </Link>
      )}
    </section>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 text-sm">
      <span className="text-muted">{label}</span>
      <b className="font-semibold">{value}</b>
    </div>
  );
}

function Todos() {
  const t = useTranslations("Trips");
  const api = useTrip();
  const [text, setText] = useState("");
  const list = [...api.todos.rows].sort((a, b) => Number(a.done) - Number(b.done) || a.sort_order - b.sort_order);
  const done = list.filter((x) => x.done).length;
  return (
    <section className={`${card} flex flex-col p-5`}>
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">{t("beforeWeGo")}</h2>
        {list.length > 0 && <span className="text-xs text-muted">{done}/{list.length}</span>}
      </div>
      <ul className="mt-1 flex flex-col">
        {list.map((x) => (
          <TodoRow key={x.id} api={api} id={x.id} />
        ))}
      </ul>
      {api.canEdit && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const title = text.trim().slice(0, 120);
            if (!title) return;
            api.todos.save({ id: crypto.randomUUID(), trip_id: api.id, title, done: false, due_date: null, sort_order: Date.now() });
            setText("");
          }}
          className="mt-2"
        >
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t("addTodo")} aria-label={t("addTodo")} className={`${field} w-full`} />
        </form>
      )}
    </section>
  );
}

function TodoRow({ api, id }: { api: TripApi; id: string }) {
  const t = useTranslations("Trips");
  const x = api.todos.rows.find((r) => r.id === id)!;
  return (
    <li className="group flex min-h-11 items-center gap-3 border-b border-line text-sm last:border-0">
      <Check checked={x.done} label={x.title} onChange={() => api.canEdit && api.todos.patch(x.id, { done: !x.done })} />
      <span className={`flex-1 ${x.done ? "text-muted line-through" : ""}`}>{x.title}</span>
      {api.canEdit && (
        <button type="button" aria-label={t("deleteItem", { name: x.title })} onClick={() => api.todos.remove(x.id)} className="h-8 w-8 rounded-full text-muted opacity-0 hover:text-clay focus:opacity-100 group-hover:opacity-100">
          ×
        </button>
      )}
    </li>
  );
}

function Links() {
  const t = useTranslations("Trips");
  const api = useTrip();
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const clean = cleanUrl(url);
  return (
    <section className={`${card} flex flex-col p-5`}>
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">{t("tripLinks")}</h2>
        {api.canEdit && !adding && (
          <button type="button" onClick={() => setAdding(true)} className={`${ghostBtn} h-8 px-3`}>
            + {t("link")}
          </button>
        )}
      </div>
      {api.links.rows.length === 0 && !adding && <p className="pt-3 text-sm text-muted">{t("linksEmpty")}</p>}
      <ul className="mt-1 flex flex-col">
        {api.links.rows.map((l) => (
          <li key={l.id} className="group flex min-h-11 items-center gap-3 border-b border-line text-sm last:border-0">
            <span className="text-sage">
              <LinkIcon size={16} />
            </span>
            <a href={l.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-ink hover:underline">
              {l.label}
            </a>
            <span className="hidden max-w-32 truncate text-xs text-muted sm:inline">{hostOf(l.url)}</span>
            {api.canEdit && (
              <button type="button" aria-label={t("deleteItem", { name: l.label })} onClick={() => api.links.remove(l.id)} className="h-8 w-8 rounded-full text-muted opacity-0 hover:text-clay focus:opacity-100 group-hover:opacity-100">
                ×
              </button>
            )}
          </li>
        ))}
      </ul>
      {adding && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!clean) return;
            api.links.save({ id: crypto.randomUUID(), trip_id: api.id, label: (label.trim() || hostOf(clean)).slice(0, 80), url: clean, sort_order: Date.now() });
            setLabel("");
            setUrl("");
            setAdding(false);
          }}
          className="mt-2 flex flex-col gap-2"
        >
          <input autoFocus value={url} onChange={(e) => setUrl(e.target.value)} placeholder={t("linkUrl")} aria-label={t("linkUrl")} className={field} />
          <input value={label} maxLength={80} onChange={(e) => setLabel(e.target.value)} placeholder={t("linkLabel")} aria-label={t("linkLabel")} className={field} />
          {url.trim() && !clean && <p className="text-xs text-clay">{t("badLink")}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAdding(false)} className={ghostBtn}>
              {t("cancel")}
            </button>
            <button type="submit" disabled={!clean} className={`${ghostBtn} border-sage text-sage`}>
              {t("add")}
            </button>
          </div>
        </form>
      )}
      <p className="pt-3 text-xs text-muted">
        {t("linksHint")}
      </p>
    </section>
  );
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
