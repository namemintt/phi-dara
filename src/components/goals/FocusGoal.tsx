"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { formatDate, type DateKey } from "@/lib/dates";
import { goalProgress, perMonth, stepDone } from "@/lib/goals";
import { formatBaht } from "@/lib/money";
import { fmtValue } from "./GoalCard";
import { useGoals } from "./useGoals";

/** The goal pinned to Today, with its progress and what to do next. */
export function FocusGoal({ today }: { today: DateKey }) {
  const t = useTranslations("Goals");
  const api = useGoals();
  const goal = api.goals.find((g) => g.pinned && !g.done_at);
  if (!goal) return null;
  const p = goalProgress(goal, api.steps, api.logs, api.saved, api.taskDone);
  const next = api.steps
    .filter((s) => s.goal_id === goal.id && !stepDone(s, api.taskDone))
    .sort((a, b) => a.sort_order - b.sort_order)[0];
  const monthly = perMonth(goal, p, today);

  return (
    <section className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-card p-5">
      <div className="flex items-center gap-2">
        <span className="h-2 w-2 rounded-full bg-amber" />
        <h2 className="font-semibold">{t("focus")}</h2>
        <Link href="/goals" className="ml-auto rounded-full border border-line px-3 py-1 text-sm font-medium hover:bg-sage-tint">
          {t("open")}
        </Link>
      </div>
      <p className="text-lg font-semibold leading-snug">{goal.title}</p>
      <div className="flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-sage-tint">
          <div className="h-full rounded-full bg-amber" style={{ width: `${Math.min(100, (p.ratio ?? 0) * 100)}%` }} />
        </div>
        <span className="text-sm font-semibold">
          {goal.kind === "steps" ? `${p.current}/${p.target}` : `${fmtValue(goal, p.current)} / ${fmtValue(goal, p.target ?? 0)}`}
        </span>
      </div>
      <p className="text-sm text-muted">
        {goal.kind === "steps"
          ? next
            ? t("nextStep", { title: next.title })
            : t("allStepsDone")
          : goal.kind === "money" && monthly
            ? t.rich("perMonth", {
                date: goal.target_date ? formatDate(goal.target_date, { month: "short", day: "numeric" }) : "",
                amount: formatBaht(monthly),
                b: (c) => <b className="font-semibold text-ink">{c}</b>,
              })
            : goal.why
              ? t("whyShown", { why: goal.why })
              : ""}
      </p>
    </section>
  );
}
