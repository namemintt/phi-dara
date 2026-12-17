"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { GoalCard } from "@/components/goals/GoalCard";
import { GoalForm } from "@/components/goals/GoalForm";
import { useGoals } from "@/components/goals/useGoals";
import { ErrorNote } from "@/components/tasks/DateNav";
import { Modal } from "@/components/top/Modal";
import type { DateKey } from "@/lib/dates";
import type { Goal } from "@/lib/goals";
import { useToday } from "@/lib/useToday";

export function GoalsView() {
  const today = useToday();
  if (!today) return <div className="h-96" aria-hidden />;
  return <GoalsScreen today={today} />;
}

function GoalsScreen({ today }: { today: DateKey }) {
  const t = useTranslations("Goals");
  const api = useGoals();
  const [show, setShow] = useState<"active" | "done">("active");
  const [form, setForm] = useState<Goal | "new" | null>(null);
  const active = api.goals.filter((g) => !g.done_at);
  const done = api.goals.filter((g) => g.done_at).sort((a, b) => (b.done_at ?? "").localeCompare(a.done_at ?? ""));
  const list = show === "active" ? active : done;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-3xl font-bold tracking-tight">{t("title")}</h1>
        <div role="tablist" className="flex rounded-full border border-line bg-card p-0.5">
          {(["active", "done"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={show === k}
              onClick={() => setShow(k)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium ${show === k ? "bg-sage text-white dark:text-paper" : "text-muted hover:text-ink"}`}
            >
              {t(k, { count: k === "active" ? active.length : done.length })}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setForm("new")} className="ml-auto h-10 rounded-full bg-sage px-5 text-sm font-semibold text-white dark:text-paper">
          + {t("newGoal")}
        </button>
      </div>

      {api.error && <ErrorNote message={api.error} onClose={api.clearError} />}

      {!api.loaded ? (
        <p className="text-sm text-muted">{t("loading")}</p>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2 xl:grid-cols-3 [&>*]:min-w-0">
          {list.map((g) => (
            <GoalCard key={g.id} goal={g} api={api} today={today} onEdit={() => setForm(g)} />
          ))}
          {show === "active" && (
            <button
              type="button"
              onClick={() => setForm("new")}
              className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-[24px] border-[1.5px] border-dashed border-line p-6 text-center hover:bg-sage-tint/40"
            >
              <span className="text-3xl" aria-hidden>
                ✦
              </span>
              <span className="text-lg font-semibold">{active.length ? t("newGoal") : t("emptyTitle")}</span>
              <span className="max-w-xs text-sm text-muted">{t("emptyBody")}</span>
            </button>
          )}
          {show === "done" && done.length === 0 && <p className="text-sm text-muted">{t("noneDone")}</p>}
        </div>
      )}

      <Modal open={form !== null} onClose={() => setForm(null)} label={t("newGoal")}>
        {form && (
          <GoalForm
            goal={form === "new" ? undefined : form}
            habits={api.habits}
            onCancel={() => setForm(null)}
            onSave={(goal, steps) => {
              if (form === "new") {
                api.addGoal({ ...goal, pinned: false }, steps).then(() => goal.pinned && api.updateGoal(goal.id, { pinned: true }));
              } else {
                const { id, ...patch } = goal;
                api.updateGoal(id, patch);
              }
              setForm(null);
            }}
          />
        )}
      </Modal>
    </div>
  );
}
