"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { AddTaskForm } from "@/components/tasks/AddTaskForm";
import { DateNav, ErrorNote } from "@/components/tasks/DateNav";
import { TaskList } from "@/components/tasks/TaskList";
import { useTasks, type TasksApi } from "@/components/tasks/useTasks";
import { GoogleEventRow } from "@/components/google/GoogleEventRow";
import { useGoogleEvents } from "@/components/google/useGoogleEvents";
import type { DayEvent } from "@/lib/google/events";
import { addDays, addMonths, formatDate, formatTime, monthGrid, sameMonth, weekDays, type DateKey } from "@/lib/dates";
import { isOverdue, priorityBg, sortTasks, type Task } from "@/lib/tasks";
import { useToday } from "@/lib/useToday";

type View = "month" | "week";
const MAX_BARS = 3;

export function CalendarView() {
  const today = useToday();
  if (!today) return <div className="h-96" aria-hidden />;
  return <CalendarScreen today={today} />;
}

function CalendarScreen({ today }: { today: DateKey }) {
  const t = useTranslations("Calendar");
  const [view, setView] = useState<View>("month");
  const [selected, setSelected] = useState<DateKey>(today);

  const days = view === "month" ? monthGrid(selected) : weekDays(selected);
  const api = useTasks(days[0], days[days.length - 1], null);
  const google = useGoogleEvents(days[0], days[days.length - 1]);
  const g = useTranslations("Google");
  const byDay = new Map<DateKey, Task[]>();
  for (const task of api.tasks) if (task.date) byDay.set(task.date, [...(byDay.get(task.date) ?? []), task]);

  const title =
    view === "month"
      ? formatDate(selected, { month: "long", year: "numeric" })
      : `${formatDate(days[0], { month: "short", day: "numeric" })} – ${formatDate(days[6], { month: "short", day: "numeric", year: "numeric" })}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-work">{t("label")}</p>
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        </div>
        <DateNav
          onPrev={() => setSelected(view === "month" ? addMonths(selected, -1) : addDays(selected, -7))}
          onNext={() => setSelected(view === "month" ? addMonths(selected, 1) : addDays(selected, 7))}
          onToday={() => setSelected(today)}
          views={[
            { key: "month", label: t("monthView") },
            { key: "week", label: t("weekView") },
          ]}
          view={view}
          onView={setView}
        />
      </div>

      {api.error && <ErrorNote message={api.error} onClose={api.clearError} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_420px] [&>*]:min-w-0">
        <div className="self-start overflow-hidden rounded-[var(--radius-card)] border border-line bg-card">
          <div className="grid grid-cols-7 border-b border-line">
            {days.slice(0, 7).map((d) => (
              <div key={d} className="py-2 text-center text-xs font-semibold uppercase tracking-wide text-muted">
                {formatDate(d, { weekday: "short" })}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 [&>*]:min-w-0">
            {days.map((day) => (
              <DayCell
                key={day}
                day={day}
                tasks={sortTasks(byDay.get(day) ?? [])}
                events={google.on(day)}
                api={api}
                today={today}
                selected={day === selected}
                dim={view === "month" && !sameMonth(day, selected)}
                tall={view === "week"}
                onSelect={() => setSelected(day)}
              />
            ))}
          </div>
        </div>

        <aside className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-card p-4 lg:self-start">
          <h2 className="px-2 font-semibold">
            {selected === today ? t("todayPanel") : formatDate(selected, { weekday: "long", month: "long", day: "numeric" })}
          </h2>
          <TaskList tasks={byDay.get(selected) ?? []} api={api} today={today} date={selected} empty={t("emptyDay")} />
          <AddTaskForm date={selected} onAdd={api.add} />
          <p className="px-2 text-xs text-muted">{t("dragHint")}</p>
          {google.on(selected).length > 0 && (
            <div className="border-t border-line pt-3">
              <h3 className="px-2 pb-1 text-xs font-semibold uppercase tracking-wider text-muted">{g("fromGoogle")}</h3>
              {google.on(selected).map((item) => (
                <GoogleEventRow key={item.event.id} item={item} />
              ))}
            </div>
          )}
          {(google.connected === false || google.reconnect) && (
            <Link
              href="/settings#google"
              className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-line px-3 py-2 text-sm text-ink-soft hover:border-sage"
            >
              {google.reconnect ? g("reconnect") : g("connectHint")}
              <span className="shrink-0 font-medium text-sage">{g("connect")}</span>
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}

function DayCell({
  day,
  tasks,
  events,
  api,
  today,
  selected,
  dim,
  tall,
  onSelect,
}: {
  day: DateKey;
  tasks: Task[];
  events: DayEvent[];
  api: TasksApi;
  today: DateKey;
  selected: boolean;
  dim: boolean;
  tall: boolean;
  onSelect: () => void;
}) {
  const t = useTranslations("Calendar");
  const [over, setOver] = useState(false);
  // Google events come first (they're fixed appointments), then tasks.
  const roomForEvents = tall ? events.length : Math.min(events.length, MAX_BARS);
  const shownEvents = events.slice(0, roomForEvents);
  const shown = tall ? tasks : tasks.slice(0, Math.max(0, MAX_BARS - shownEvents.length));
  const hidden = tasks.length - shown.length + events.length - shownEvents.length;
  const hasOverdue = tasks.some((x) => isOverdue(x, today));
  const isToday = day === today;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={formatDate(day, { weekday: "long", month: "long", day: "numeric" })}
      onClick={onSelect}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelect())}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("text/task-id")) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        setOver(false);
        const id = e.dataTransfer.getData("text/task-id");
        if (!id) return;
        e.preventDefault();
        const task = api.tasks.find((x) => x.id === id);
        if (task && task.date !== day) api.moveTo([id], day);
      }}
      className={`flex cursor-pointer flex-col gap-1 border-b border-r border-line p-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-sage sm:p-2 [&:nth-child(7n)]:border-r-0 ${
        tall ? "min-h-64" : "min-h-16 sm:min-h-28"
      } ${selected ? "bg-sage-tint/60" : over ? "bg-sage-tint/40" : "hover:bg-paper"} ${dim ? "opacity-45" : ""}`}
    >
      <div className="flex items-center gap-1">
        <span
          className={`flex h-6 min-w-6 items-center justify-center rounded-full text-xs font-semibold sm:text-sm ${
            isToday ? "bg-sage px-1.5 text-white dark:text-paper" : ""
          }`}
        >
          {Number(day.slice(8))}
        </span>
        {hasOverdue && <span className="h-1.5 w-1.5 rounded-full bg-clay" title={t("overdueDot")} />}
      </div>

      {/* Phones: dots */}
      <div className="flex flex-wrap gap-0.5 sm:hidden">
        {events.slice(0, 2).map((item) => (
          <span key={item.event.id} className="h-1.5 w-1.5 rounded-full border border-work" />
        ))}
        {tasks.slice(0, 4).map((task) => (
          <span key={task.id} className={`h-1.5 w-1.5 rounded-full ${priorityBg[task.priority]} ${task.done_at ? "opacity-40" : ""}`} />
        ))}
      </div>

      {/* Larger screens: bars */}
      <ul className="hidden flex-col gap-1 sm:flex">
        {shownEvents.map((item) => (
          <li
            key={item.event.id}
            title={item.event.title}
            className="flex items-center gap-1.5 rounded-md border border-work/40 px-1.5 py-0.5 text-xs text-ink-soft"
          >
            {item.time && <span className="shrink-0 tabular-nums text-muted">{formatTime(item.time)}</span>}
            <span className={tall ? "break-words" : "truncate"}>{item.event.title}</span>
          </li>
        ))}
        {shown.map((task) => (
          <li
            key={task.id}
            draggable
            onDragStart={(e) => {
              e.stopPropagation();
              e.dataTransfer.setData("text/task-id", task.id);
              e.dataTransfer.effectAllowed = "move";
            }}
            title={task.title}
            className={`flex items-center gap-1.5 rounded-md bg-paper px-1.5 py-0.5 text-xs ${
              task.done_at ? "text-muted line-through opacity-60" : ""
            }`}
          >
            <span className={`h-3 w-1 shrink-0 self-start mt-0.5 rounded-full ${priorityBg[task.priority]}`} />
            <span className={tall ? "break-words" : "truncate"}>{task.title}</span>
          </li>
        ))}
        {hidden > 0 && <li className="px-1.5 text-xs font-medium text-muted">{t("more", { count: hidden })}</li>}
      </ul>
    </div>
  );
}
