"use client";

import { useTranslations } from "next-intl";
import type { DateKey } from "@/lib/dates";
import { sortTasks, type Task } from "@/lib/tasks";
import { TaskRow } from "./TaskRow";
import type { TasksApi } from "./useTasks";

/**
 * A sorted, drag-to-reorder list. Dropping a task on a row puts it just above
 * that row (and on that row's day); dropping on empty space puts it last.
 */
export function TaskList({
  tasks,
  api,
  today,
  date,
  showDate = false,
  empty,
}: {
  tasks: Task[];
  api: TasksApi;
  today: DateKey;
  /** The day this list belongs to; tasks dropped on it move here. */
  date?: DateKey;
  showDate?: boolean;
  empty?: string;
}) {
  const t = useTranslations("Tasks");
  const sorted = sortTasks(tasks);

  function dropBefore(draggedId: string, target: Task) {
    const untimed = sortTasks(api.tasks.filter((x) => x.date === target.date && !x.time && x.id !== draggedId));
    const i = untimed.findIndex((x) => x.id === target.id);
    const prev = i > 0 ? untimed[i - 1] : undefined;
    const sort_order = i === -1
      ? (untimed.at(-1)?.sort_order ?? 0) + 1
      : prev
        ? (prev.sort_order + target.sort_order) / 2
        : target.sort_order - 1;
    api.update(draggedId, { date: target.date, sort_order });
  }

  return (
    <ul
      className="@container flex min-h-10 flex-col"
      onDragOver={(e) => {
        if (date && e.dataTransfer.types.includes("text/task-id")) e.preventDefault();
      }}
      onDrop={(e) => {
        const id = e.dataTransfer.getData("text/task-id");
        if (!date || !id) return;
        e.preventDefault();
        const dragged = api.tasks.find((x) => x.id === id);
        if (dragged && dragged.date !== date) api.moveTo([id], date);
      }}
    >
      {sorted.map((task) => (
        <TaskRow key={task.id} task={task} api={api} today={today} showDate={showDate} onDropTask={dropBefore} />
      ))}
      {sorted.length === 0 && <li className="px-2 py-3 text-sm text-muted">{empty ?? t("empty")}</li>}
    </ul>
  );
}
