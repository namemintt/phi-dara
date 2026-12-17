"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ProjectForm } from "@/components/projects/ProjectForm";
import { useProjects } from "@/components/projects/ProjectsProvider";
import { daysUntil } from "@/components/projects/dueLabel";
import { AddTaskForm } from "@/components/tasks/AddTaskForm";
import { ErrorNote } from "@/components/tasks/DateNav";
import { TaskRow } from "@/components/tasks/TaskRow";
import { useTasks } from "@/components/tasks/useTasks";
import { formatDate, type DateKey } from "@/lib/dates";
import { projectBg, projectColor, type Project } from "@/lib/projects";
import { useToday } from "@/lib/useToday";
import { nextTasks } from "../ProjectsView";

export function ProjectView() {
  const { id } = useParams<{ id: string }>();
  const today = useToday();
  const { projects, loaded } = useProjects();
  const t = useTranslations("Projects");
  const project = projects.find((p) => p.id === id);
  if (!today || !loaded) return <p className="text-sm text-muted">{t("loading")}</p>;
  if (!project) {
    return (
      <div className="flex flex-col items-start gap-3">
        <Link href="/projects" className="text-sm text-sage">‹ {t("back")}</Link>
        <p className="text-muted">{t("notFound")}</p>
      </div>
    );
  }
  return <ProjectScreen project={project} today={today} />;
}

function ProjectScreen({ project, today }: { project: Project; today: DateKey }) {
  const t = useTranslations("Projects");
  const router = useRouter();
  const { updateProject, removeProject, error, clearError } = useProjects();
  const api = useTasks(null, null, null, project.id);
  const [editing, setEditing] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [newDate, setNewDate] = useState<DateKey | "">("");

  const color = projectBg[projectColor(project)];
  const mine = api.tasks.filter((x) => x.project_id === project.id);
  const todo = nextTasks(mine);
  const done = mine.filter((x) => x.done_at);
  const upcoming = todo.filter((x) => x.date && x.date >= today).slice(0, 3);
  const days = project.due_date ? daysUntil(project.due_date, today) : null;
  const isDone = project.status === "done";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <Link href="/projects" className="text-sm text-sage hover:underline">‹ {t("back")}</Link>
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <span className={`h-3.5 w-3.5 shrink-0 rounded-full ${color}`} />
            <h1 className="min-w-0 text-3xl font-bold tracking-tight">{project.name}</h1>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${isDone ? "bg-paper text-muted" : "bg-sage-tint text-sage"}`}>
              {isDone ? t("statusDone") : t("statusActive")}
            </span>
          </div>
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <button type="button" onClick={() => setEditing(!editing)} className="h-9 rounded-full border border-line bg-card px-4 text-sm font-medium hover:border-sage">
            {t("edit")}
          </button>
          <button
            type="button"
            onClick={() => updateProject(project.id, { status: isDone ? "active" : "done" })}
            className="h-9 rounded-full border border-line bg-card px-4 text-sm font-medium hover:border-sage"
          >
            {isDone ? t("reopen") : t("markDone")}
          </button>
        </div>
      </div>

      {(error || api.error) && (
        <ErrorNote
          message={(error ?? api.error)!}
          onClose={() => {
            clearError();
            api.clearError();
          }}
        />
      )}

      {editing && (
        <section className="rounded-[var(--radius-card)] border border-sage/50 bg-card p-5">
          <ProjectForm
            initial={project}
            submitLabel={t("save")}
            onCancel={() => setEditing(false)}
            onSubmit={(v) => {
              updateProject(project.id, v);
              setEditing(false);
            }}
          />
          <div className="mt-4 flex justify-end border-t border-line pt-3">
            <button
              type="button"
              onClick={async () => {
                if (!confirmDelete) return setConfirmDelete(true);
                await removeProject(project.id);
                router.replace("/projects");
              }}
              className="rounded-full px-3 py-1 text-xs font-medium text-clay hover:bg-clay/10"
            >
              {confirmDelete ? t("confirmDelete") : t("delete")}
            </button>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_420px] [&>*]:min-w-0">
        <section className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-card p-5">
          <div className="flex flex-wrap items-center gap-3 px-1">
            <h2 className="font-semibold">{t("tasks")}</h2>
            {mine.length > 0 && (
              <>
                <span className="h-1.5 min-w-24 flex-1 overflow-hidden rounded-full bg-sage-tint sm:max-w-64">
                  <span className={`block h-full rounded-full ${color}`} style={{ width: `${(done.length / mine.length) * 100}%` }} />
                </span>
                <span className="text-sm text-muted">{t("doneOf", { done: done.length, total: mine.length })}</span>
              </>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <AddTaskForm date={newDate || null} onAdd={api.add} project={project.id} />
            <label className="flex items-center gap-2 px-1 text-xs text-muted">
              {t("dateOptional")}
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="rounded-lg border border-line bg-paper px-2 py-1 text-xs text-ink-soft"
              />
            </label>
          </div>

          {!api.loaded ? (
            <p className="px-1 text-sm text-muted">{t("loading")}</p>
          ) : (
            <>
              {todo.length > 0 ? (
                <div>
                  <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted">{t("todo", { count: todo.length })}</p>
                  <ul className="flex flex-col">
                    {todo.map((task) => (
                      <TaskRow key={task.id} task={task} api={api} today={today} showDate hideProject />
                    ))}
                  </ul>
                </div>
              ) : (
                mine.length > 0 && <p className="px-2 text-sm text-muted">{t("allDone")}</p>
              )}
              {done.length > 0 && (
                <div>
                  <button type="button" onClick={() => setShowDone(!showDone)} className="px-2 py-1 text-sm font-medium text-sage">
                    {showDone ? t("hideDone") : t("showDone", { count: done.length })}
                  </button>
                  {showDone && (
                    <ul className="flex flex-col">
                      {done.map((task) => (
                        <TaskRow key={task.id} task={task} api={api} today={today} showDate hideProject />
                      ))}
                    </ul>
                  )}
                </div>
              )}
              <p className="px-1 text-xs text-muted">{t("hint")}</p>
            </>
          )}
        </section>

        <aside className="flex flex-col gap-4">
          <section className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-card p-5">
            <h2 className="font-semibold">{t("about")}</h2>
            {project.description && <p className="whitespace-pre-line text-sm leading-relaxed text-ink-soft">{project.description}</p>}
            <div className="flex justify-between gap-3 text-sm">
              <span className="text-muted">{t("due")}</span>
              {project.due_date ? (
                <span className={`text-right font-medium ${days !== null && days <= 7 && !isDone ? "text-clay" : ""}`}>
                  {formatDate(project.due_date, { weekday: "short", month: "short", day: "numeric" })}
                  {!isDone && days !== null && ` · ${days < 0 ? t("overdueBy", { count: -days }) : t("daysLeft", { count: days })}`}
                </span>
              ) : (
                <span className="text-muted">{t("noDue")}</span>
              )}
            </div>
          </section>
          <section className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-line bg-card p-5">
            <h2 className="font-semibold">{t("comingUp")}</h2>
            {upcoming.length === 0 ? (
              <p className="text-sm text-muted">{t("nothingScheduled")}</p>
            ) : (
              <ul className="flex flex-col">
                {upcoming.map((task) => (
                  <li key={task.id} className="flex items-center gap-3 border-b border-line py-2 text-sm last:border-0">
                    <span className="w-14 shrink-0 text-muted">{formatDate(task.date!, { weekday: "short", day: "numeric" })}</span>
                    <span className="truncate">{task.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
