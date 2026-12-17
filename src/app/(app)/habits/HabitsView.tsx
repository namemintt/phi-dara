"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Check } from "@/components/Check";
import { SelfCareFrame } from "@/components/selfcare/SelfCareFrame";
import type { SelfCareApi } from "@/components/selfcare/useSelfCare";
import type { DateKey } from "@/lib/dates";
import { habitStreak, type Habit } from "@/lib/selfcare";

const HISTORY_DAYS = 400;
type Idea = { name: string; target: number; unit: string };

export function HabitsView() {
  return (
    <SelfCareFrame kind="habits" historyDays={HISTORY_DAYS}>
      {(api, selected, today) => <Habits api={api} date={selected} today={today} />}
    </SelfCareFrame>
  );
}

function Habits({ api, date, today }: { api: SelfCareApi; date: DateKey; today: DateKey }) {
  const t = useTranslations("SelfCare");
  const habits = [...api.habits].sort((a, b) => a.sort_order - b.sort_order);
  const met = habits.filter((h) => api.count("habit", h.id, date) >= h.target_per_day).length;

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_420px] [&>*]:min-w-0">
      <section className="rounded-[var(--radius-card)] border border-line bg-card p-4">
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="font-semibold">{t("habitsTitle")}</h2>
          {habits.length > 0 && <span className="text-sm text-muted">{t("metOf", { done: met, total: habits.length })}</span>}
        </div>
        {habits.length === 0 ? (
          <p className="px-1 py-2 text-sm text-muted">{t("noHabits")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {habits.map((h) => (
              <HabitRow key={h.id} habit={h} api={api} date={date} today={today} />
            ))}
          </ul>
        )}
      </section>
      <NewHabit api={api} />
    </div>
  );
}

function HabitRow({ habit, api, date, today }: { habit: Habit; api: SelfCareApi; date: DateKey; today: DateKey }) {
  const t = useTranslations("SelfCare");
  const [editing, setEditing] = useState(false);
  const count = api.count("habit", habit.id, date);
  const target = habit.target_per_day;
  const done = count >= target;
  const streak = habitStreak(habit, api.counts, today, HISTORY_DAYS);
  const set = (n: number) => api.setCount("habit", habit.id, date, Math.max(0, n));

  if (editing) return <HabitEditor habit={habit} api={api} onClose={() => setEditing(false)} />;

  return (
    <li className="flex items-center gap-3 px-1 py-3">
      {target === 1 && <Check checked={done} label={habit.name} onChange={() => set(done ? 0 : 1)} />}
      <button type="button" onClick={() => setEditing(true)} className="flex min-w-0 flex-1 flex-col text-left">
        <span className={`truncate text-[15px] ${done && target === 1 ? "text-muted line-through opacity-70" : ""}`}>
          {habit.name}
        </span>
        <span className="text-xs text-muted">
          {target > 1 && `${t("goal", { target, unit: habit.unit ?? "" })} · `}
          {streak > 0 ? t("streak", { count: streak }) : t("noStreak")}
        </span>
        {target > 1 && (
          <span className="mt-1.5 h-1.5 w-full max-w-56 overflow-hidden rounded-full bg-sage-tint">
            <span className="block h-full rounded-full bg-sage transition-all" style={{ width: `${Math.min(1, count / target) * 100}%` }} />
          </span>
        )}
      </button>
      {target > 1 && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={t("less", { name: habit.name })}
            onClick={() => set(count - 1)}
            disabled={count === 0}
            className="h-8 w-8 rounded-full border border-line text-lg leading-none hover:border-sage disabled:opacity-40"
          >
            −
          </button>
          <span className={`w-14 text-center text-sm font-semibold tabular-nums ${done ? "text-sage" : ""}`}>
            {count}/{target}
          </span>
          <button
            type="button"
            aria-label={t("more", { name: habit.name })}
            onClick={() => set(count + 1)}
            className="h-8 w-8 rounded-full border border-line text-lg leading-none hover:border-sage"
          >
            +
          </button>
        </div>
      )}
    </li>
  );
}

function HabitFields({
  name,
  target,
  unit,
  onName,
  onTarget,
  onUnit,
}: {
  name: string;
  target: number;
  unit: string;
  onName: (v: string) => void;
  onTarget: (v: number) => void;
  onUnit: (v: string) => void;
}) {
  const t = useTranslations("SelfCare");
  const field = "min-w-0 rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-sage";
  return (
    <>
      <input
        value={name}
        maxLength={60}
        onChange={(e) => onName(e.target.value)}
        placeholder={t("habitNamePlaceholder")}
        aria-label={t("habitName")}
        className={field}
      />
      <div className="flex items-center gap-2 text-sm">
        <span className="text-muted">{t("timesPerDay")}</span>
        <input
          type="number"
          min={1}
          max={99}
          value={target}
          onChange={(e) => onTarget(Math.min(99, Math.max(1, Number(e.target.value) || 1)))}
          aria-label={t("timesPerDay")}
          className={`${field} w-16`}
        />
        <input
          value={unit}
          maxLength={20}
          onChange={(e) => onUnit(e.target.value)}
          placeholder={t("unitPlaceholder")}
          aria-label={t("unit")}
          className={`${field} flex-1`}
        />
      </div>
    </>
  );
}

function HabitEditor({ habit, api, onClose }: { habit: Habit; api: SelfCareApi; onClose: () => void }) {
  const t = useTranslations("SelfCare");
  const [name, setName] = useState(habit.name);
  const [target, setTarget] = useState(habit.target_per_day);
  const [unit, setUnit] = useState(habit.unit ?? "");
  return (
    <li className="py-2">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          api.updateHabit(habit.id, { name: name.trim(), target_per_day: target, unit: unit.trim() || null });
          onClose();
        }}
        className="flex flex-col gap-2 rounded-xl border border-sage/50 p-3"
      >
        <HabitFields name={name} target={target} unit={unit} onName={setName} onTarget={setTarget} onUnit={setUnit} />
        <div className="flex items-center gap-2">
          <button type="submit" className="rounded-full bg-sage px-4 py-1.5 text-sm font-medium text-white dark:text-paper">
            {t("save")}
          </button>
          <button type="button" onClick={onClose} className="px-3 text-sm text-muted hover:text-ink">
            {t("cancel")}
          </button>
          <button
            type="button"
            onClick={() => api.removeHabit(habit.id)}
            className="ml-auto rounded-full px-3 py-1.5 text-sm text-clay hover:bg-clay/10"
          >
            {t("delete")}
          </button>
        </div>
      </form>
    </li>
  );
}

function NewHabit({ api }: { api: SelfCareApi }) {
  const t = useTranslations("SelfCare");
  const ideas = t.raw("habitIdeas") as Idea[];
  const [name, setName] = useState("");
  const [target, setTarget] = useState(1);
  const [unit, setUnit] = useState("");
  const taken = new Set(api.habits.map((h) => h.name.toLowerCase()));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        api.addHabit(name.trim(), target, unit.trim() || null);
        setName("");
        setTarget(1);
        setUnit("");
      }}
      className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-card p-4"
    >
      <h2 className="font-semibold">{t("newHabit")}</h2>
      <HabitFields name={name} target={target} unit={unit} onName={setName} onTarget={setTarget} onUnit={setUnit} />
      <button
        type="submit"
        disabled={!name.trim()}
        className="self-start rounded-full bg-sage px-4 py-1.5 text-sm font-medium text-white disabled:opacity-40 dark:text-paper"
      >
        {t("addHabit")}
      </button>
      <div className="flex flex-col gap-1.5 border-t border-line pt-3">
        <span className="text-xs text-muted">{t("ideas")}</span>
        <div className="flex flex-wrap gap-1.5">
          {ideas
            .filter((i) => !taken.has(i.name.toLowerCase()))
            .map((i) => (
              <button
                key={i.name}
                type="button"
                onClick={() => api.addHabit(i.name, i.target, i.unit || null)}
                className="rounded-full border border-line px-3 py-1 text-xs hover:border-sage hover:text-sage"
              >
                + {i.name}
              </button>
            ))}
        </div>
      </div>
    </form>
  );
}
