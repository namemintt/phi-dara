"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { BellIcon } from "../icons";
import { useProfile } from "../ProfileProvider";
import { createClient } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/env";
import { addDays, formatDate, formatTime, toKey } from "@/lib/dates";
import { TASKS_CHANGED } from "@/lib/events";
import { TASK_COLUMNS, priorityBg, type Task } from "@/lib/tasks";
import { formatBaht } from "@/lib/money";
import { useMoneyToday } from "../money/useMoneyToday";
import { useSocialPosts } from "../social/useSocialPosts";
import { PlatformBadge } from "../social/parts";

type State = { timed: Task[]; overdue: number };

/** The bell at the top: what's timed for today and what's overdue. */
export function RemindersPanel({ className }: { className: string }) {
  const nav = useTranslations("Nav");
  const t = useTranslations("Reminders");
  const profile = useProfile();
  const supabase = useMemo(() => createClient(), []);
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<State | null>(null);
  const [reload, setReload] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const todayKey = toKey(new Date());
  const money = useMoneyToday(todayKey);
  const bills = money.on ? money.due : [];
  const social = useSocialPosts(addDays(todayKey, -7), todayKey);
  const posts = social.posts.filter((p) => p.status !== "posted");

  useEffect(() => {
    const again = () => setReload((n) => n + 1);
    window.addEventListener(TASKS_CHANGED, again);
    return () => window.removeEventListener(TASKS_CHANGED, again);
  }, []);

  useEffect(() => {
    if (!supabaseConfigured) return;
    let cancelled = false;
    const today = toKey(new Date());
    Promise.all([
      supabase.from("tasks").select(TASK_COLUMNS).eq("date", today).not("time", "is", null).is("done_at", null).order("time"),
      supabase.from("tasks").select("id", { count: "exact", head: true }).lt("date", today).is("done_at", null),
    ]).then(([a, b]) => {
      if (cancelled || a.error) return;
      setState({ timed: ((a.data ?? []) as Task[]).filter((x) => x.time && !x.done_at), overdue: b.count ?? 0 });
    });
    return () => {
      cancelled = true;
    };
  }, [supabase, reload, open]);

  // Close when clicking elsewhere or pressing Esc.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const timedOn = profile?.reminders?.timed ?? true;
  const now = new Date();
  const nowTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const upcoming = state?.timed.filter((x) => (x.time ?? "") >= nowTime) ?? [];
  const missed = state?.timed.filter((x) => (x.time ?? "") < nowTime) ?? [];
  const dot = (timedOn && upcoming.length > 0) || (state?.overdue ?? 0) > 0 || bills.length > 0 || posts.length > 0;

  return (
    <div ref={box} className="relative hidden sm:block">
      <button
        aria-label={nav("reminders")}
        aria-expanded={open}
        className={`${className} relative`}
        onClick={() => setOpen(!open)}
      >
        <BellIcon />
        {dot && <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-clay ring-2 ring-card" />}
      </button>
      {open && (
        <div className="absolute right-0 top-13 z-40 w-80 rounded-[20px] border border-line bg-card p-4 shadow-xl">
          <h2 className="font-semibold">{t("title")}</h2>

          {(state?.overdue ?? 0) > 0 && (
            <Link
              href="/tasks"
              onClick={() => setOpen(false)}
              className="mt-3 flex items-center justify-between rounded-xl bg-clay/10 px-3 py-2 text-sm text-clay hover:bg-clay/15"
            >
              {t("overdue", { count: state!.overdue })}
              <span className="font-medium">→</span>
            </Link>
          )}

          <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-muted">{t("today")}</p>
          {!timedOn ? (
            <p className="mt-2 text-sm text-muted">{t("off")}</p>
          ) : upcoming.length + missed.length === 0 ? (
            <p className="mt-2 text-sm text-muted">{t("none")}</p>
          ) : (
            <ul className="mt-1">
              {[...upcoming, ...missed].map((task) => (
                <li key={task.id} className={`flex items-center gap-3 py-1.5 text-sm ${missed.includes(task) ? "opacity-60" : ""}`}>
                  <span className="w-16 shrink-0 tabular-nums text-muted">{formatTime(task.time!)}</span>
                  <span className={`h-2 w-2 shrink-0 rounded-full ${priorityBg[task.priority]}`} />
                  <span className="truncate">{task.title}</span>
                </li>
              ))}
            </ul>
          )}

          {bills.length > 0 && (
            <>
              <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-muted">{t("bills")}</p>
              <ul className="mt-1">
                {bills.map(({ bill, due }) => (
                  <li key={bill.id}>
                    <Link href="/money" onClick={() => setOpen(false)} className="flex items-center gap-3 py-1.5 text-sm hover:underline">
                      <span className={`w-16 shrink-0 text-xs ${due <= todayKey ? "font-semibold text-clay" : "text-muted"}`}>
                        {due < todayKey ? t("billLate") : due === todayKey ? t("billToday") : formatDate(due, { month: "short", day: "numeric" })}
                      </span>
                      <span className="flex-1 truncate">{bill.name}</span>
                      <span className="font-medium">{formatBaht(bill.amount)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}

          {posts.length > 0 && (
            <>
              <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-muted">{t("posts")}</p>
              <ul className="mt-1">
                {posts.map((p) => (
                  <li key={p.id}>
                    <Link href="/social/plan" onClick={() => setOpen(false)} className="flex items-center gap-3 py-1.5 text-sm hover:underline">
                      <span className={`w-16 shrink-0 text-xs ${p.date! < todayKey ? "font-semibold text-clay" : "text-muted"}`}>
                        {p.date! < todayKey ? t("billLate") : (p.time ?? t("billToday"))}
                      </span>
                      <PlatformBadge platform={p.platform} />
                      <span className="flex-1 truncate">{p.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}

          <p className="mt-4 border-t border-line pt-3 text-xs leading-relaxed text-muted">{t("note")}</p>
          <div className="mt-2 flex justify-between text-sm">
            <Link href="/tasks" onClick={() => setOpen(false)} className="font-medium text-sage hover:underline">
              {t("seeTasks")}
            </Link>
            <Link href="/settings" onClick={() => setOpen(false)} className="text-ink-soft hover:underline">
              {t("settings")}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
