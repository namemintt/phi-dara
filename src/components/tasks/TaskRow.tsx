"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { formatDate, formatTime, type DateKey } from "@/lib/dates";
import { isOverdue, priorityBg, sortOrderFor, type Priority, type Task } from "@/lib/tasks";
import { ProjectPicker, ProjectTag } from "../projects/ProjectPicker";
import { GoogleSyncToggle } from "../google/GoogleSyncToggle";
import { PriorityPicker } from "./PriorityPicker";
import type { TaskPatch, TasksApi } from "./useTasks";

type Props = {
  task: Task;
  api: TasksApi;
  today: DateKey;
  showDate?: boolean;
  /** Leave out the project tag (e.g. on the project's own page). */
  hideProject?: boolean;
  /** Called when another task is dropped on this row (to reorder). */
  onDropTask?: (draggedId: string, target: Task) => void;
};

export function TaskRow({ task, api, today, showDate = false, hideProject = false, onDropTask }: Props) {
  const t = useTranslations("Tasks");
  const g = useTranslations("Google");
  const [editing, setEditing] = useState(false);
  const [over, setOver] = useState(false);
  const done = Boolean(task.done_at);

  if (editing) return <TaskEditor task={task} api={api} onClose={() => setEditing(false)} />;

  return (
    <li
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/task-id", task.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onDragOver={(e) => {
        if (!onDropTask || !e.dataTransfer.types.includes("text/task-id")) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        setOver(false);
        const id = e.dataTransfer.getData("text/task-id");
        if (onDropTask && id && id !== task.id) {
          e.preventDefault();
          e.stopPropagation();
          onDropTask(id, task);
        }
      }}
      className={`group flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-paper ${
        over ? "border-t-2 border-sage" : "border-t-2 border-transparent"
      }`}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={done ? t("markUndone") : t("markDone")}
        onClick={() => api.toggle(task)}
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 ${
          done ? "border-sage bg-sage text-white dark:text-paper" : "border-line hover:border-sage"
        }`}
      >
        {done && (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" aria-hidden>
            <path d="M5 12l5 5 9-10" />
          </svg>
        )}
      </button>
      <span className={`h-2 w-2 shrink-0 rounded-full ${priorityBg[task.priority]}`} title={t(`prio.${task.priority}`)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <button
          type="button"
          onClick={() => setEditing(true)}
          className={`truncate text-left text-[15px] ${done ? "text-muted line-through opacity-70" : ""}`}
        >
          {task.title}
        </button>
        {showDate && (
          <span className="flex min-w-0 items-center gap-2">
            <span className={`shrink-0 text-xs ${isOverdue(task, today) ? "text-clay" : "text-muted"}`}>
              {task.date ? formatDate(task.date, { weekday: "short", month: "short", day: "numeric" }) : t("noDate")}
              {task.time && ` · ${formatTime(task.time)}`}
            </span>
            {!hideProject && <ProjectTag projectId={task.project_id} />}
          </span>
        )}
        {/* On phones the tag sits under the title so the title keeps its room */}
        {!showDate && !hideProject && task.project_id && (
          <span className="flex min-w-0 @lg:hidden">
            <ProjectTag projectId={task.project_id} />
          </span>
        )}
      </div>
      {!showDate && !hideProject && task.project_id && (
        <span className="hidden min-w-0 shrink @lg:flex">
          <ProjectTag projectId={task.project_id} />
        </span>
      )}
      {task.google_sync && task.date && (
        <span title={g("inGoogle")} aria-label={g("inGoogle")} className="h-2.5 w-2.5 shrink-0 rounded-[3px] border-2 border-work" />
      )}
      {!showDate && task.time && <span className="shrink-0 text-xs tabular-nums text-muted">{formatTime(task.time)}</span>}
      {isOverdue(task, today) && (
        <button
          type="button"
          onClick={() => api.moveTo([task.id], today)}
          className="shrink-0 whitespace-nowrap rounded-full border border-line px-2 py-0.5 text-xs font-medium text-sage hover:border-sage"
        >
          {t("moveToToday")}
        </button>
      )}
    </li>
  );
}

function TaskEditor({ task, api, onClose }: { task: Task; api: TasksApi; onClose: () => void }) {
  const t = useTranslations("Tasks");
  const [title, setTitle] = useState(task.title);
  const [date, setDate] = useState(task.date);
  const [time, setTime] = useState(task.time?.slice(0, 5) ?? "");
  const [priority, setPriority] = useState<Priority>(task.priority);
  const [projectId, setProjectId] = useState(task.project_id);
  const [sync, setSync] = useState(Boolean(task.google_sync));

  function save(e: React.FormEvent) {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    // Only project tasks may go without a date.
    if (!date && !projectId) return;
    const patch: TaskPatch = { title: clean.slice(0, 500), time: time || null, priority, project_id: projectId };
    if (sync !== Boolean(task.google_sync)) patch.google_sync = sync;
    if (date !== task.date) {
      api.moveTo([task.id], date);
    } else if (priority !== task.priority) {
      const sameDay = api.tasks.filter((x) => x.date === date && x.id !== task.id);
      patch.sort_order = sortOrderFor(priority, sameDay);
    }
    api.update(task.id, patch);
    onClose();
  }

  const field = "rounded-lg border border-line bg-paper px-2 py-1 text-sm";
  return (
    <li className="rounded-xl border border-sage/50 bg-card p-3">
      <form onSubmit={save} className="flex flex-col gap-3">
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && onClose()}
          aria-label={t("title")}
          className="bg-transparent text-[15px] font-medium outline-none"
        />
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={date ?? ""}
            onChange={(e) => setDate(e.target.value || (projectId ? null : date))}
            aria-label={t("date")}
            className={field}
          />
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label={t("time")} className={field} />
          <PriorityPicker value={priority} onChange={setPriority} />
          <ProjectPicker value={projectId} onChange={setProjectId} />
        </div>
        <GoogleSyncToggle checked={sync} onChange={setSync} hasDate={Boolean(date)} />
        {!date && !projectId && <p className="text-xs text-clay">{t("needDate")}</p>}
        <div className="flex items-center gap-2">
          <button type="submit" className="rounded-full bg-sage px-4 py-1.5 text-sm font-medium text-white dark:text-paper">
            {t("save")}
          </button>
          <button type="button" onClick={onClose} className="rounded-full px-3 py-1.5 text-sm text-muted hover:text-ink">
            {t("cancel")}
          </button>
          <button
            type="button"
            onClick={() => {
              api.remove(task.id);
              onClose();
            }}
            className="ml-auto rounded-full px-3 py-1.5 text-sm text-clay hover:bg-clay/10"
          >
            {t("delete")}
          </button>
        </div>
      </form>
    </li>
  );
}
