"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { AddTaskForm } from "@/components/tasks/AddTaskForm";
import { DateNav, ErrorNote } from "@/components/tasks/DateNav";
import { TaskList } from "@/components/tasks/TaskList";
import { useTasks } from "@/components/tasks/useTasks";
import { addDays, formatDate, startOfWeek, weekDays, type DateKey } from "@/lib/dates";
import { isOverdue } from "@/lib/tasks";
import { useToday } from "@/lib/useToday";

type View = "day" | "week";

export function TasksView() {
  const today = useToday();
  // ?date=YYYY-MM-DD opens that day (used by Search and Reminders).
  const param = useSearchParams().get("date");
  const start = param && /^\d{4}-\d{2}-\d{2}$/.test(param) ? param : null;
  if (!today) return <div className="h-96" aria-hidden />;
  return <TasksScreen key={start ?? "today"} today={today} start={start ?? today} />;
}

function TasksScreen({ today, start }: { today: DateKey; start: DateKey }) {
  const t = useTranslations("Tasks");
  const [view, setView] = useState<View>("day");
  const [selected, setSelected] = useState<DateKey>(start);

  const week = weekDays(selected);
  const from = week[0] < today ? week[0] : today;
  const horizon = addDays(today, 7);
  const to = week[6] > horizon ? week[6] : horizon;
  const api = useTasks(from, to, today);

  const step = view === "day" ? 1 : 7;
  const dayTasks = api.tasks.filter((x) => x.date === selected);
  const doneCount = dayTasks.filter((x) => x.done_at).length;
  const overdue = api.tasks.filter((x) => isOverdue(x, today));
  const upcoming = api.tasks.filter((x) => x.date !== null && x.date > today && x.date <= horizon && !x.done_at);

  const heading =
    view === "day"
      ? formatDate(selected, { weekday: "long", month: "long", day: "numeric" })
      : t("weekOf", { date: formatDate(startOfWeek(selected), { month: "long", day: "numeric" }) });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-work">{t("label")}</p>
          <h1 className="text-3xl font-bold tracking-tight">{selected === today && view === "day" ? t("today") : heading}</h1>
          {selected === today && view === "day" && <p className="text-sm text-muted">{heading}</p>}
        </div>
        <DateNav
          onPrev={() => setSelected(addDays(selected, -step))}
          onNext={() => setSelected(addDays(selected, step))}
          onToday={() => setSelected(today)}
          views={[
            { key: "day", label: t("dayView") },
            { key: "week", label: t("weekView") },
          ]}
          view={view}
          onView={setView}
        />
      </div>

      {api.error && <ErrorNote message={api.error} onClose={api.clearError} />}

      <AddTaskForm date={selected} onAdd={api.add} inputId="add-task" />
      {view === "week" && (
        <p className="-mt-4 px-1 text-xs text-muted">
          {t("addingTo", { date: formatDate(selected, { weekday: "long", month: "short", day: "numeric" }) })}
        </p>
      )}

      {view === "day" ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_420px] [&>*]:min-w-0">
          <section className="rounded-[var(--radius-card)] border border-line bg-card p-4">
            <div className="mb-2 flex items-center justify-between px-2">
              <h2 className="font-semibold">{t("listTitle")}</h2>
              {dayTasks.length > 0 && (
                <span className="text-sm text-muted">{t("doneOf", { done: doneCount, total: dayTasks.length })}</span>
              )}
            </div>
            {dayTasks.length > 0 && (
              <div className="mx-2 mb-3 h-1.5 overflow-hidden rounded-full bg-sage-tint">
                <div className="h-full rounded-full bg-work transition-all" style={{ width: `${(doneCount / dayTasks.length) * 100}%` }} />
              </div>
            )}
            {api.loaded ? (
              <TaskList tasks={dayTasks} api={api} today={today} date={selected} empty={t("emptyDay")} />
            ) : (
              <p className="px-2 py-3 text-sm text-muted">{t("loading")}</p>
            )}
          </section>

          <aside className="flex flex-col gap-6">
            {overdue.length > 0 && (
              <section className="rounded-[var(--radius-card)] border border-clay/40 bg-card p-4">
                <div className="mb-2 flex items-center justify-between gap-2 px-2">
                  <h2 className="font-semibold">{t("overdueTitle", { count: overdue.length })}</h2>
                  <button
                    type="button"
                    onClick={() => api.moveTo(overdue.map((x) => x.id), today)}
                    className="shrink-0 whitespace-nowrap rounded-full border border-line px-3 py-1 text-xs font-medium text-sage hover:border-sage"
                  >
                    {t("moveAll")}
                  </button>
                </div>
                <TaskList tasks={overdue} api={api} today={today} showDate />
              </section>
            )}
            <section className="rounded-[var(--radius-card)] border border-line bg-card p-4">
              <h2 className="mb-2 px-2 font-semibold">{t("upcomingTitle")}</h2>
              <TaskList tasks={upcoming} api={api} today={today} showDate empty={t("upcomingEmpty")} />
            </section>
          </aside>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 xl:grid-cols-3 [&>*]:min-w-0">
          {week.map((day) => {
            const list = api.tasks.filter((x) => x.date === day);
            const active = day === selected;
            return (
              <section
                key={day}
                className={`rounded-[var(--radius-card)] border bg-card p-3 ${active ? "border-sage" : "border-line"}`}
              >
                <button
                  type="button"
                  onClick={() => setSelected(day)}
                  className="mb-1 flex w-full items-baseline justify-between px-2 text-left"
                >
                  <span className={`font-semibold ${day === today ? "text-sage" : ""}`}>
                    {formatDate(day, { weekday: "long" })}
                  </span>
                  <span className="text-sm text-muted">{formatDate(day, { month: "short", day: "numeric" })}</span>
                </button>
                <TaskList tasks={list} api={api} today={today} date={day} empty={t("emptyShort")} />
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
