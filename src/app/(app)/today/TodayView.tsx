"use client";

import { useMoneyToday } from "@/components/money/useMoneyToday";
import { FocusGoal } from "@/components/goals/FocusGoal";
import { ToPost } from "@/components/social/ToPost";
import { NextTrip } from "@/components/trips/NextTrip";
import { formatBaht } from "@/lib/money";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { Check } from "@/components/Check";
import { MoonProgress } from "@/components/MoonProgress";
import { useProfile } from "@/components/ProfileProvider";
import { DayTheme } from "@/components/selfcare/DayTheme";
import { selfCareProgress } from "@/components/selfcare/progress";
import { useSelfCare, type SelfCareApi } from "@/components/selfcare/useSelfCare";
import { WeekStrip } from "@/components/selfcare/WeekStrip";
import { AddTaskForm } from "@/components/tasks/AddTaskForm";
import { ErrorNote } from "@/components/tasks/DateNav";
import { useTasks, type TasksApi } from "@/components/tasks/useTasks";
import { TodayHeader } from "@/components/TodayHeader";
import { ProjectTag } from "@/components/projects/ProjectPicker";
import { addDays, formatDate, formatTime, weekDays, type DateKey } from "@/lib/dates";
import { colorOf, habitStreak, routineBg, stepRunsOn, type Habit } from "@/lib/selfcare";
import { isOverdue, priorityBg, sortTasks, type Task } from "@/lib/tasks";
import { useGoogleEvents } from "@/components/google/useGoogleEvents";
import type { DayEvent } from "@/lib/google/events";
import { useToday } from "@/lib/useToday";

const HISTORY_DAYS = 400;
type Part = { done: number; total: number };
const pct = (p: Part) => (p.total ? Math.round((p.done / p.total) * 100) : 0);

export function TodayView() {
  const today = useToday();
  if (!today) {
    return (
      <section className="rounded-[var(--radius-card)] border border-line bg-card p-8">
        <TodayHeader />
      </section>
    );
  }
  return <TodayScreen today={today} />;
}

function TodayScreen({ today }: { today: DateKey }) {
  const t = useTranslations("Today");
  const sections = useProfile()?.sections ?? null;
  const show = {
    work: !sections || sections.includes("tasks"),
    routines: !sections || sections.includes("routines"),
    habits: !sections || sections.includes("habits"),
    goals: !sections || sections.includes("goals"),
    social: !sections || sections.includes("social"),
    trips: !sections || sections.includes("trips"),
  };
  const [selected, setSelected] = useState<DateKey>(today);
  const days = weekDays(selected);
  const lastDay = days[6] > today ? days[6] : today;
  const tasks = useTasks(days[0], lastDay, today);
  const google = useGoogleEvents(selected, selected);
  const care = useSelfCare(days[0], lastDay, addDays(today, -HISTORY_DAYS));

  const workOf = (d: DateKey): Part => {
    if (!show.work) return { done: 0, total: 0 };
    const list = tasks.tasks.filter((x) => x.date === d);
    return { done: list.filter((x) => x.done_at).length, total: list.length };
  };
  const stepsOf = (d: DateKey): Part => (show.routines ? selfCareProgress(care, d, "steps") : { done: 0, total: 0 });
  const habitsOf = (d: DateKey): Part => (show.habits ? selfCareProgress(care, d, "habits") : { done: 0, total: 0 });
  const dayOf = (d: DateKey): Part => {
    const parts = [workOf(d), stepsOf(d), habitsOf(d)];
    return { done: parts.reduce((s, p) => s + p.done, 0), total: parts.reduce((s, p) => s + p.total, 0) };
  };

  const work = workOf(selected);
  const steps = stepsOf(selected);
  const habits = habitsOf(selected);
  const all = dayOf(selected);
  const loaded = tasks.loaded && care.loaded;
  const error = tasks.error ?? care.error;

  return (
    <div className="flex flex-col gap-5">
      {/* Day header */}
      <section className="flex flex-col gap-6 rounded-[var(--radius-card)] border border-line bg-card p-6 sm:flex-row sm:items-center sm:p-8">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <TodayHeader />
          {selected !== today && (
            <p className="w-fit rounded-full bg-sage-tint px-3 py-1 text-sm font-medium text-sage">
              {t("viewing", { date: formatDate(selected, { weekday: "long", month: "long", day: "numeric" }) })}
            </p>
          )}
          <DayTheme
            key={`${selected}|${care.themes.get(selected) ?? ""}`}
            date={selected}
            value={care.themes.get(selected) ?? ""}
            onSave={(v) => care.setTheme(selected, v)}
          />
        </div>
        <div className="flex items-center gap-5 sm:flex-col sm:gap-3">
          <div className="relative">
            <MoonProgress id="today-moon" value={loaded && all.total ? all.done / all.total : null} size={128} />
            {loaded && all.total > 0 && (
              <span className="absolute inset-0 flex items-center justify-center text-2xl font-bold text-ink/80">
                {pct(all)}%
              </span>
            )}
          </div>
          {loaded && (
            <div className="flex flex-col gap-1.5 text-sm sm:items-center">
              {all.total === 0 ? (
                <span className="text-muted">{t("nothingYet")}</span>
              ) : (
                <div className="flex flex-wrap gap-1.5 sm:justify-center">
                  {show.work && <Chip color="bg-work" label={t("work")} part={work} />}
                  {show.routines && <Chip color="bg-selfcare" label={t("selfCare")} part={steps} />}
                  {show.habits && <Chip color="bg-sage" label={t("habits")} part={habits} />}
                </div>
              )}
              {selected === today && <MoneyChips today={today} />}
            </div>
          )}
        </div>
      </section>

      <WeekStrip
        days={days}
        selected={selected}
        today={today}
        progress={dayOf}
        onSelect={setSelected}
        onShiftWeek={(dir) => setSelected(addDays(selected, dir * 7))}
        onToday={() => setSelected(today)}
      />

      {error && (
        <ErrorNote
          message={error}
          onClose={() => {
            tasks.clearError();
            care.clearError();
          }}
        />
      )}

      {!loaded ? (
        <p className="text-sm text-muted">{t("loading")}</p>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 [&>*]:min-w-0">
          {show.work && <WorkCard api={tasks} date={selected} today={today} part={work} />}
          {show.routines && <SelfCareCard api={care} date={selected} part={steps} />}
          {show.habits && <HabitsCard api={care} date={selected} today={today} part={habits} />}
          {show.work && <ScheduleCard api={tasks} date={selected} google={google.on(selected)} />}
          {show.social && <ToPost date={selected} today={today} />}
          {show.goals && <FocusGoal today={today} />}
          {show.trips && <NextTrip today={today} />}
        </div>
      )}
    </div>
  );
}

function Chip({ color, label, part }: { color: string; label: string; part: Part }) {
  return (
    <span className="flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs">
      <span className={`h-2 w-2 rounded-full ${color}`} />
      {label}
      <span className="font-semibold tabular-nums">
        {part.done}/{part.total}
      </span>
    </span>
  );
}

function Card({
  title,
  href,
  color,
  part,
  children,
}: {
  title: string;
  href: string;
  color: string;
  part?: Part;
  children: React.ReactNode;
}) {
  const t = useTranslations("Today");
  return (
    <section className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-card p-5">
      <div className="flex items-center gap-3">
        <span className={`h-2.5 w-2.5 rounded-full ${color}`} />
        <h2 className="flex-1 font-semibold">{title}</h2>
        {part && part.total > 0 && (
          <span className="text-sm tabular-nums text-muted">
            {part.done}/{part.total}
          </span>
        )}
        <Link href={href} className="rounded-full border border-line px-3 py-1 text-xs font-medium hover:border-sage">
          {t("open")}
        </Link>
      </div>
      {part && part.total > 0 && (
        <div className="h-1.5 overflow-hidden rounded-full bg-sage-tint">
          <div className={`h-full rounded-full ${color} transition-all`} style={{ width: `${pct(part)}%` }} />
        </div>
      )}
      {children}
    </section>
  );
}

const PREVIEW = 3;

function WorkCard({ api, date, today, part }: { api: TasksApi; date: DateKey; today: DateKey; part: Part }) {
  const t = useTranslations("Today");
  const list = sortTasks(api.tasks.filter((x) => x.date === date));
  // Unfinished first, so the next thing to do is on top.
  const ordered = [...list.filter((x) => !x.done_at), ...list.filter((x) => x.done_at)];
  const overdue = date === today ? api.tasks.filter((x) => isOverdue(x, today)).length : 0;

  return (
    <Card title={t("work")} href="/tasks" color="bg-work" part={part}>
      {ordered.length === 0 ? (
        <p className="text-sm text-muted">{t("noTasks")}</p>
      ) : (
        <ul className="flex flex-col">
          {ordered.slice(0, PREVIEW).map((task) => (
            <li key={task.id} className="flex items-center gap-3 py-1.5">
              <Check checked={Boolean(task.done_at)} label={task.title} onChange={() => api.toggle(task)} />
              <span className={`h-2 w-2 shrink-0 rounded-full ${priorityBg[task.priority]}`} />
              <span className={`min-w-0 flex-1 truncate text-[15px] ${task.done_at ? "text-muted line-through opacity-70" : ""}`}>
                {task.title}
              </span>
              <ProjectTag projectId={task.project_id} />
              {task.time && <span className="text-xs tabular-nums text-muted">{formatTime(task.time)}</span>}
            </li>
          ))}
          {ordered.length > PREVIEW && (
            <li className="pt-1 text-xs font-medium text-muted">{t("more", { count: ordered.length - PREVIEW })}</li>
          )}
        </ul>
      )}
      <AddTaskForm date={date} onAdd={api.add} compact />
      {overdue > 0 && (
        <Link href="/tasks" className="text-xs font-medium text-clay hover:underline">
          {t("overdue", { count: overdue })}
        </Link>
      )}
    </Card>
  );
}

function SelfCareCard({ api, date, part }: { api: SelfCareApi; date: DateKey; part: Part }) {
  const t = useTranslations("Today");
  const routineOrder = new Map(api.routines.map((r, i) => [r.id, i]));
  const todays = api.steps
    .filter((s) => stepRunsOn(s, date) && routineOrder.has(s.routine_id))
    .sort((a, b) => routineOrder.get(a.routine_id)! - routineOrder.get(b.routine_id)! || a.sort_order - b.sort_order);
  const isDone = (id: string) => api.count("step", id, date) > 0;
  const ordered = [...todays.filter((s) => !isDone(s.id)), ...todays.filter((s) => isDone(s.id))];

  return (
    <Card title={t("selfCare")} href="/routines" color="bg-selfcare" part={part}>
      {api.routines.length === 0 ? (
        <EmptyLink text={t("noRoutines")} href="/routines" cta={t("createRoutine")} />
      ) : ordered.length === 0 ? (
        <p className="text-sm text-muted">{t("noSteps")}</p>
      ) : (
        <ul className="flex flex-col">
          {ordered.slice(0, PREVIEW).map((s) => {
            const routine = api.routines.find((r) => r.id === s.routine_id)!;
            const done = isDone(s.id);
            return (
              <li key={s.id} className="flex items-center gap-3 py-1.5">
                <Check checked={done} label={s.name} onChange={() => api.setCount("step", s.id, date, done ? 0 : 1)} />
                <span className={`min-w-0 flex-1 truncate text-[15px] ${done ? "text-muted line-through opacity-70" : ""}`}>
                  {s.name}
                </span>
                <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted">
                  <span className={`h-2 w-2 rounded-full ${routineBg[colorOf(routine)]}`} />
                  {routine.name}
                </span>
              </li>
            );
          })}
          {ordered.length > PREVIEW && (
            <li className="pt-1 text-xs font-medium text-muted">{t("more", { count: ordered.length - PREVIEW })}</li>
          )}
        </ul>
      )}
    </Card>
  );
}

function HabitsCard({ api, date, today, part }: { api: SelfCareApi; date: DateKey; today: DateKey; part: Part }) {
  const t = useTranslations("Today");
  const habits = [...api.habits].sort((a, b) => a.sort_order - b.sort_order);
  return (
    <Card title={t("habits")} href="/habits" color="bg-sage" part={part}>
      {habits.length === 0 ? (
        <EmptyLink text={t("noHabits")} href="/habits" cta={t("addHabit")} />
      ) : (
        <ul className="flex flex-col">
          {habits.map((h) => (
            <HabitLine key={h.id} habit={h} api={api} date={date} today={today} />
          ))}
        </ul>
      )}
    </Card>
  );
}

function HabitLine({ habit, api, date, today }: { habit: Habit; api: SelfCareApi; date: DateKey; today: DateKey }) {
  const t = useTranslations("Today");
  const count = api.count("habit", habit.id, date);
  const target = habit.target_per_day;
  const done = count >= target;
  const streak = habitStreak(habit, api.counts, today, HISTORY_DAYS);
  const set = (n: number) => api.setCount("habit", habit.id, date, Math.max(0, n));
  const round = "h-7 w-7 rounded-full border border-line text-base leading-none hover:border-sage disabled:opacity-40";

  return (
    <li className="flex items-center gap-3 py-1.5">
      {target === 1 ? (
        <Check checked={done} label={habit.name} onChange={() => set(done ? 0 : 1)} />
      ) : (
        <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] ${done ? "bg-sage text-white dark:text-paper" : "bg-sage-tint text-sage"}`}>
          {done ? "✓" : ""}
        </span>
      )}
      <span className={`min-w-0 flex-1 truncate text-[15px] ${done && target === 1 ? "text-muted line-through opacity-70" : ""}`}>
        {habit.name}
      </span>
      {streak > 0 && <span className="shrink-0 text-xs text-muted">{t("streak", { count: streak })}</span>}
      {target > 1 && (
        <span className="flex shrink-0 items-center gap-1">
          <button type="button" aria-label={t("less", { name: habit.name })} onClick={() => set(count - 1)} disabled={count === 0} className={round}>
            −
          </button>
          <span className="w-10 text-center text-xs font-semibold tabular-nums">
            {count}/{target}
          </span>
          <button type="button" aria-label={t("plus", { name: habit.name })} onClick={() => set(count + 1)} className={round}>
            +
          </button>
        </span>
      )}
    </li>
  );
}

function ScheduleCard({ api, date, google }: { api: TasksApi; date: DateKey; google: DayEvent[] }) {
  const t = useTranslations("Today");
  const g = useTranslations("Google");
  const timed = sortTasks(api.tasks.filter((x) => x.date === date && x.time));
  // Merge Google events with timed tasks, in time order; all-day events go first.
  const rows = [
    ...google.map((item) => ({ key: `g:${item.event.id}`, time: item.time ?? "", item, task: null })),
    ...timed.map((task) => ({ key: task.id, time: task.time!, item: null, task })),
  ].sort((a, b) => a.time.localeCompare(b.time));
  return (
    <Card title={t("schedule")} href="/calendar" color="bg-amber">
      {rows.length === 0 ? (
        <p className="text-sm text-muted">{t("noSchedule")}</p>
      ) : (
        <ol className="flex flex-col">
          {rows.map(({ key, item, task }) =>
            item ? (
              <li key={key} className="flex items-center gap-4 border-l-2 border-work/50 py-2 pl-4">
                <span className="w-16 shrink-0 text-sm font-semibold tabular-nums">
                  {item.time ? formatTime(item.time) : g("allDay")}
                </span>
                <a
                  href={item.event.link ?? undefined}
                  target="_blank"
                  rel="noreferrer"
                  title={g("openInGoogle")}
                  className="min-w-0 flex-1 truncate text-[15px] hover:underline"
                >
                  {item.event.title}
                </a>
                <span className="h-2.5 w-2.5 shrink-0 rounded-[3px] border-2 border-work" title={g("title")} />
              </li>
            ) : (
              <TimedRow key={key} task={task!} />
            ),
          )}
        </ol>
      )}
    </Card>
  );
}

function TimedRow({ task }: { task: Task }) {
  return (
    <li className="flex items-center gap-4 border-l-2 border-line py-2 pl-4">
      <span className="w-16 shrink-0 text-sm font-semibold tabular-nums">{formatTime(task.time!)}</span>
      <span className={`min-w-0 flex-1 truncate text-[15px] ${task.done_at ? "text-muted line-through opacity-70" : ""}`}>
        {task.title}
      </span>
      <span className={`h-2 w-2 shrink-0 rounded-full ${priorityBg[task.priority]}`} />
    </li>
  );
}

function EmptyLink({ text, href, cta }: { text: string; href: string; cta: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-muted">{text}</p>
      <Link href={href} className="rounded-full bg-sage px-3 py-1 text-xs font-medium text-white dark:text-paper">
        {cta}
      </Link>
    </div>
  );
}

/** Today's spending and bills due, linking to Money. */
function MoneyChips({ today }: { today: DateKey }) {
  const t = useTranslations("Money");
  const money = useMoneyToday(today, 0);
  if (!money.on || !money.loaded) return null;
  return (
    <div className="flex flex-wrap gap-1.5 sm:justify-center">
      <Link href="/money" className="rounded-full bg-paper px-3 py-1 text-xs font-medium text-ink-soft hover:bg-sage-tint">
        {t("spentToday", { amount: formatBaht(money.spentToday) })}
      </Link>
      {money.due.length > 0 && (
        <Link href="/money" className="rounded-full bg-clay/10 px-3 py-1 text-xs font-semibold text-clay hover:bg-clay/15">
          {t("billsDue", { count: money.due.length })}
        </Link>
      )}
    </div>
  );
}
