"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { ProjectPicker } from "../projects/ProjectPicker";
import { moneyField } from "../money/EntryForm";
import type { DateKey } from "@/lib/dates";
import type { Goal, GoalKind } from "@/lib/goals";
import { parseAmount } from "@/lib/money";
import type { Habit } from "@/lib/selfcare";

type NewStep = { title: string; due_date: DateKey | null };

/** Create a goal (with first steps), or edit one's details. */
export function GoalForm({
  goal,
  habits,
  onSave,
  onCancel,
  initialTitle = "",
}: {
  goal?: Goal;
  habits: Habit[];
  onSave: (g: Goal, steps: NewStep[]) => void;
  onCancel: () => void;
  initialTitle?: string;
}) {
  const t = useTranslations("Goals");
  const [title, setTitle] = useState(goal?.title ?? initialTitle);
  const [why, setWhy] = useState(goal?.why ?? "");
  const [kind, setKind] = useState<GoalKind>(goal?.kind ?? "steps");
  const [target, setTarget] = useState(goal?.target_value ? String(goal.target_value) : "");
  const [unit, setUnit] = useState(goal?.unit ?? "");
  const [date, setDate] = useState<DateKey | "">(goal?.target_date ?? "");
  const [habitId, setHabitId] = useState<string | null>(goal?.habit_id ?? null);
  const [projectId, setProjectId] = useState<string | null>(goal?.project_id ?? null);
  const [pinned, setPinned] = useState(goal?.pinned ?? false);
  const [steps, setSteps] = useState<NewStep[]>([{ title: "", due_date: null }]);

  const value = parseAmount(target);
  const needsTarget = kind !== "steps";
  const ready = title.trim() && (!needsTarget || value !== null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    onSave(
      {
        id: goal?.id ?? crypto.randomUUID(),
        title: title.trim().slice(0, 80),
        why: why.trim().slice(0, 300) || null,
        kind,
        target_value: needsTarget ? value : null,
        unit: kind === "number" ? unit.trim().slice(0, 20) || null : null,
        target_date: date || null,
        habit_id: habitId,
        project_id: projectId,
        pinned,
        done_at: goal?.done_at ?? null,
        sort_order: goal?.sort_order ?? Date.now() / 1e6,
      },
      kind === "steps" && !goal
        ? steps.filter((s) => s.title.trim()).map((s) => ({ title: s.title.trim().slice(0, 200), due_date: s.due_date }))
        : [],
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-bold tracking-tight">{goal ? t("editGoal") : t("newGoal")}</h2>
        {!goal && <p className="text-sm text-muted">{t("newHint")}</p>}
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {t("goalTitle")}
        <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("titlePlaceholder")} maxLength={80} className={`${moneyField} font-normal`} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {t("why")}
        <input value={why} onChange={(e) => setWhy(e.target.value)} placeholder={t("whyPlaceholder")} maxLength={300} className={`${moneyField} font-normal`} />
      </label>

      {!goal && (
        <div className="flex flex-col gap-1.5 text-sm font-medium">
          {t("kind")}
          <div className="grid grid-cols-3 gap-2 font-normal">
            {(["steps", "money", "number"] as const).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={kind === k}
                onClick={() => setKind(k)}
                className={`rounded-2xl border px-3 py-2.5 text-left ${kind === k ? "border-ink bg-ink text-paper" : "border-line bg-card hover:bg-sage-tint"}`}
              >
                <span className="block text-sm font-semibold">{t(`kind_${k}`)}</span>
                <span className={`block text-xs ${kind === k ? "text-paper/75" : "text-muted"}`}>{t(`kindHint_${k}`)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        {kind === "money" && (
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {t("targetAmount")}
            <input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="฿50,000" className={`${moneyField} font-normal`} />
          </label>
        )}
        {kind === "number" && (
          <div className="col-span-2 grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              {t("targetNumber")}
              <input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="12" className={`${moneyField} font-normal`} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              {t("unit")}
              <input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder={t("unitPlaceholder")} maxLength={20} className={`${moneyField} font-normal`} />
            </label>
          </div>
        )}
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("byWhen")}
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${moneyField} font-normal`} />
        </label>
      </div>

      {kind === "steps" && !goal && (
        <div className="flex flex-col gap-2 text-sm font-medium">
          {t("firstSteps")}
          {steps.map((s, i) => (
            <div key={i} className="flex gap-2 font-normal">
              <input
                value={s.title}
                onChange={(e) => {
                  const next = steps.map((x, j) => (j === i ? { ...x, title: e.target.value } : x));
                  // Keep one empty row at the end to type into.
                  if (i === steps.length - 1 && e.target.value) next.push({ title: "", due_date: null });
                  setSteps(next);
                }}
                placeholder={t("stepPlaceholder", { n: i + 1 })}
                aria-label={t("stepPlaceholder", { n: i + 1 })}
                maxLength={200}
                className={`${moneyField} min-w-0 flex-1 py-1.5`}
              />
              <input
                type="date"
                value={s.due_date ?? ""}
                onChange={(e) => setSteps(steps.map((x, j) => (j === i ? { ...x, due_date: e.target.value || null } : x)))}
                aria-label={t("stepDate")}
                className={`${moneyField} w-40 py-1.5`}
              />
            </div>
          ))}
          <p className="text-xs font-normal text-muted">{t("stepsToTasks")}</p>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("habit")}
          <select value={habitId ?? ""} onChange={(e) => setHabitId(e.target.value || null)} className={`${moneyField} font-normal`}>
            <option value="">{t("noHabit")}</option>
            {habits.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-col gap-1.5 text-sm font-medium">
          {t("project")}
          <div className="font-normal">
            <ProjectPicker value={projectId} onChange={setProjectId} />
          </div>
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="h-4 w-4 accent-[var(--sage)]" />
        {t("pinToToday")}
      </label>

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onCancel} className="rounded-full px-4 py-2.5 font-medium text-ink-soft hover:text-ink">
          {t("cancel")}
        </button>
        <button type="submit" disabled={!ready} className="rounded-full bg-sage px-5 py-2.5 font-semibold text-white disabled:opacity-40 dark:text-paper">
          {goal ? t("save") : t("create")}
        </button>
      </div>
    </form>
  );
}
