"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check } from "../Check";
import { Ring } from "../money/Ring";
import { moneyField } from "../money/EntryForm";
import { useProjects } from "../projects/ProjectsProvider";
import { formatDate, type DateKey } from "@/lib/dates";
import { goalProgress, perMonth, stepDone, type Goal } from "@/lib/goals";
import { formatBaht, parseAmount } from "@/lib/money";
import { projectBg, projectColor } from "@/lib/projects";
import { habitStreak } from "@/lib/selfcare";
import type { GoalsApi } from "./useGoals";

const tagTone = {
  steps: "bg-work/15 text-work",
  money: "bg-sage-tint text-sage",
  number: "bg-lilac/15 text-lilac",
} as const;

export const fmtValue = (goal: Goal, n: number) =>
  goal.kind === "money" ? formatBaht(n) : `${Number.isInteger(n) ? n : n.toFixed(1)}`;

export function GoalCard({ goal, api, today, onEdit }: { goal: Goal; api: GoalsApi; today: DateKey; onEdit: () => void }) {
  const t = useTranslations("Goals");
  const { projects } = useProjects();
  const p = goalProgress(goal, api.steps, api.logs, api.saved, api.taskDone);
  const project = projects.find((x) => x.id === goal.project_id);
  const habit = api.habits.find((h) => h.id === goal.habit_id);
  const done = Boolean(goal.done_at);

  return (
    <section className={`flex flex-col gap-3 rounded-[24px] border border-line bg-card p-5 ${done ? "opacity-80" : ""}`}>
      <div className="flex items-center gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${tagTone[goal.kind]}`}>{t(`kind_${goal.kind}`)}</span>
        {goal.pinned && !done && <span className="rounded-full bg-amber/15 px-2.5 py-0.5 text-xs font-medium text-amber">★ {t("onToday")}</span>}
        {done && <span className="rounded-full bg-sage-tint px-2.5 py-0.5 text-xs font-medium text-sage">✓ {t("achieved")}</span>}
        <Menu goal={goal} api={api} onEdit={onEdit} />
      </div>
      <div>
        <h2 className="text-lg font-semibold leading-snug">{goal.title}</h2>
        {goal.why && <p className="text-sm text-muted">{t("whyShown", { why: goal.why })}</p>}
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
          {goal.target_date && <span>{t("by", { date: formatDate(goal.target_date, { month: "short", day: "numeric", year: "numeric" }) })}</span>}
          {project && (
            <Link href={`/projects/${project.id}`} className="flex items-center gap-1 rounded-full bg-paper px-2 py-0.5 hover:underline">
              <span className={`h-1.5 w-1.5 rounded-full ${projectBg[projectColor(project)]}`} />
              {project.name}
            </Link>
          )}
        </div>
      </div>

      {goal.kind === "steps" && <Steps goal={goal} api={api} done={done} />}
      {goal.kind === "money" && <Savings goal={goal} api={api} today={today} done={done} />}
      {goal.kind === "number" && <Count goal={goal} api={api} today={today} done={done} />}

      {habit && (
        <div className="flex items-center gap-3 rounded-xl bg-paper px-3 py-2 text-sm">
          <span aria-hidden>🌿</span>
          <span className="flex-1">
            {t("habit")}: <b className="font-semibold">{habit.name}</b>
            <span className="block text-xs text-muted">{t("streak", { count: habitStreak(habit, api.counts, today) })}</span>
          </span>
        </div>
      )}

      {!done && p.ratio !== null && p.ratio >= 1 && (
        <button
          type="button"
          onClick={() => api.updateGoal(goal.id, { done_at: new Date().toISOString(), pinned: false })}
          className="rounded-full bg-amber/15 px-4 py-2 text-sm font-semibold text-amber"
        >
          ✦ {t("reachedIt")}
        </button>
      )}
    </section>
  );
}

function Menu({ goal, api, onEdit }: { goal: Goal; api: GoalsApi; onEdit: () => void }) {
  const t = useTranslations("Goals");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const item = "block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-sage-tint";
  const done = Boolean(goal.done_at);
  return (
    <div ref={box} className="relative ml-auto">
      <button type="button" aria-label={t("more")} aria-expanded={open} onClick={() => setOpen(!open)} className="h-8 w-8 rounded-full text-lg leading-none text-muted hover:bg-sage-tint">
        ⋯
      </button>
      {open && (
        <div className="absolute right-0 top-9 z-30 w-48 rounded-2xl border border-line bg-card p-1.5 shadow-xl" role="menu">
          {!done && (
            <button type="button" role="menuitem" className={item} onClick={() => (api.updateGoal(goal.id, { pinned: !goal.pinned }), setOpen(false))}>
              {goal.pinned ? t("unpin") : t("pin")}
            </button>
          )}
          <button type="button" role="menuitem" className={item} onClick={() => (onEdit(), setOpen(false))}>
            {t("edit")}
          </button>
          <button
            type="button"
            role="menuitem"
            className={item}
            onClick={() => (api.updateGoal(goal.id, done ? { done_at: null } : { done_at: new Date().toISOString(), pinned: false }), setOpen(false))}
          >
            {done ? t("reopen") : t("markDone")}
          </button>
          <button
            type="button"
            role="menuitem"
            className={`${item} text-clay hover:bg-clay/10`}
            onClick={() => {
              if (window.confirm(t("deleteConfirm", { title: goal.title }))) api.removeGoal(goal.id);
              setOpen(false);
            }}
          >
            {t("delete")}
          </button>
        </div>
      )}
    </div>
  );
}

function Steps({ goal, api, done }: { goal: Goal; api: GoalsApi; done: boolean }) {
  const t = useTranslations("Goals");
  const steps = api.steps.filter((s) => s.goal_id === goal.id).sort((a, b) => a.sort_order - b.sort_order);
  const finished = steps.filter((s) => stepDone(s, api.taskDone)).length;
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-sage-tint">
          <div className="h-full rounded-full bg-work" style={{ width: `${steps.length ? (finished / steps.length) * 100 : 0}%` }} />
        </div>
        <span className="text-sm font-semibold">
          {finished}/{steps.length}
        </span>
      </div>
      <ul className="divide-y divide-line">
        {steps.map((s) => {
          const ok = stepDone(s, api.taskDone);
          return (
            <li key={s.id} className="group flex min-h-[40px] items-center gap-3 text-[15px]">
              <Check checked={ok} onChange={() => api.toggleStep(s, !ok)} label={s.title} />
              <span className={`min-w-0 flex-1 ${ok ? "text-muted line-through" : ""}`}>{s.title}</span>
              {s.task_id && <span className="rounded-full bg-work/15 px-2 py-0.5 text-[11px] font-medium text-work">{t("inTasks")}</span>}
              {s.due_date && <span className="text-xs text-muted">{formatDate(s.due_date, { month: "short", day: "numeric" })}</span>}
              <button
                type="button"
                aria-label={t("removeStep", { title: s.title })}
                onClick={() => api.removeStep(s)}
                className="h-6 w-6 rounded-full text-muted opacity-0 hover:text-clay focus:opacity-100 group-hover:opacity-100"
              >
                ×
              </button>
            </li>
          );
        })}
      </ul>
      {!done && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) return;
            api.addStep(goal, title.trim().slice(0, 200), due || null);
            setTitle("");
            setDue("");
          }}
          className="flex gap-2"
        >
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={`+ ${t("addStep")}`} aria-label={t("addStep")} maxLength={200} className={`${moneyField} min-w-0 flex-1 py-1.5 text-sm`} />
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label={t("stepDate")} className={`${moneyField} w-36 py-1.5 text-sm`} />
        </form>
      )}
      {!done && <p className="text-xs text-muted">{t("stepsToTasks")}</p>}
    </div>
  );
}

function Savings({ goal, api, today, done }: { goal: Goal; api: GoalsApi; today: DateKey; done: boolean }) {
  const t = useTranslations("Goals");
  const p = goalProgress(goal, [], [], api.saved);
  const monthly = perMonth(goal, p, today);
  const list = api.saved.filter((e) => e.goal_id === goal.id).slice(0, 3);
  const [amount, setAmount] = useState("");
  const value = parseAmount(amount);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-center py-1">
        <Ring value={p.ratio} size={160}>
          <span className="text-2xl font-bold leading-none">{formatBaht(p.current)}</span>
          <span className="mt-1 text-xs text-muted">{t("of", { target: formatBaht(p.target ?? 0) })}</span>
        </Ring>
      </div>
      {monthly !== null && monthly > 0 && !done && (
        <p className="rounded-xl bg-paper px-3 py-2 text-sm">
          {t.rich("perMonth", {
            date: formatDate(goal.target_date!, { month: "short", day: "numeric" }),
            amount: formatBaht(monthly),
            b: (c) => <b className="font-semibold">{c}</b>,
          })}
        </p>
      )}
      {list.length > 0 && (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{t("fromMoney")}</p>
          <ul className="divide-y divide-line">
            {list.map((e) => (
              <li key={e.id} className="flex min-h-[34px] items-center justify-between text-sm">
                <span className="text-muted">{formatDate(e.date, { month: "short", day: "numeric" })}</span>
                <b className={e.kind === "income" ? "text-clay" : ""}>
                  {e.kind === "income" ? "-" : "+"}
                  {formatBaht(e.amount)}
                </b>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!done && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (value === null) return;
            api.addSaving(goal, value, today);
            setAmount("");
          }}
          className="flex gap-2"
        >
          <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="฿0" aria-label={t("amountToSave")} className={`${moneyField} min-w-0 flex-1 py-2`} />
          <button type="submit" disabled={value === null} className="rounded-full bg-sage px-4 text-sm font-semibold text-white disabled:opacity-40 dark:text-paper">
            + {t("addMoney")}
          </button>
          <button
            type="button"
            disabled={value === null}
            onClick={() => {
              api.addSaving(goal, value!, today, true);
              setAmount("");
            }}
            className="rounded-full border border-line px-3 text-sm font-medium disabled:opacity-40"
          >
            {t("takeOut")}
          </button>
        </form>
      )}
      {!done && <p className="text-xs text-muted">{t("savingsNote")}</p>}
    </div>
  );
}

function Count({ goal, api, today, done }: { goal: Goal; api: GoalsApi; today: DateKey; done: boolean }) {
  const t = useTranslations("Goals");
  const p = goalProgress(goal, [], api.logs, []);
  const target = p.target ?? 0;
  const [value, setValue] = useState("1");
  const n = Number(value.replace(",", "."));
  const blocks = Number.isInteger(target) && target > 0 && target <= 30;

  return (
    <div className="flex flex-col gap-3">
      {blocks ? (
        <div className="flex gap-1.5" aria-hidden>
          {Array.from({ length: target }, (_, i) => (
            <span key={i} className={`h-6 flex-1 rounded-md ${i < p.current ? "bg-lilac" : "bg-sage-tint"}`} />
          ))}
        </div>
      ) : (
        <div className="h-2 overflow-hidden rounded-full bg-sage-tint">
          <div className="h-full rounded-full bg-lilac" style={{ width: `${Math.min(100, (p.ratio ?? 0) * 100)}%` }} />
        </div>
      )}
      <p className="text-sm">
        <b className="font-semibold">{fmtValue(goal, p.current)}</b> / {fmtValue(goal, target)} {goal.unit ?? ""}
      </p>
      {!done && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!Number.isFinite(n) || n === 0) return;
            api.addLog(goal, Math.round(n * 100) / 100, today);
            setValue("1");
          }}
          className="flex gap-2"
        >
          <input inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} aria-label={t("logAmount")} className={`${moneyField} w-20 py-2`} />
          <button type="submit" className="flex-1 rounded-full border border-line text-sm font-medium hover:bg-sage-tint">
            + {t("logProgress")}
          </button>
        </form>
      )}
    </div>
  );
}
