"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { ProjectForm } from "@/components/projects/ProjectForm";
import { useProjects } from "@/components/projects/ProjectsProvider";
import { daysUntil } from "@/components/projects/dueLabel";
import { ErrorNote } from "@/components/tasks/DateNav";
import { useTasks } from "@/components/tasks/useTasks";
import { formatDate, type DateKey } from "@/lib/dates";
import { projectBg, projectColor, type Project } from "@/lib/projects";
import type { Task } from "@/lib/tasks";
import { useToday } from "@/lib/useToday";

/** Unfinished tasks, dated ones first by date, then the rest in order. */
export function nextTasks(list: Task[]) {
  return list
    .filter((t) => !t.done_at)
    .sort((a, b) => {
      if (a.date && b.date) return a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? "");
      if (a.date) return -1;
      if (b.date) return 1;
      return a.sort_order - b.sort_order;
    });
}

export function ProjectsView() {
  const today = useToday();
  if (!today) return <div className="h-96" aria-hidden />;
  return <ProjectsScreen today={today} />;
}

function ProjectsScreen({ today }: { today: DateKey }) {
  const t = useTranslations("Projects");
  const { projects, loaded, error, clearError, addProject } = useProjects();
  const tasks = useTasks(null, null, null, "all");
  const [show, setShow] = useState<"active" | "done">("active");
  const [creating, setCreating] = useState(false);
  const active = projects.filter((p) => p.status === "active");
  const done = projects.filter((p) => p.status === "done");
  const list = show === "active" ? active : done;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <p className="text-sm font-semibold text-work">{t("label")}</p>
          <h1 className="text-3xl font-bold tracking-tight">{t("title")}</h1>
        </div>
        <div role="tablist" className="flex rounded-full border border-line bg-card p-0.5">
          {(["active", "done"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={show === k}
              onClick={() => setShow(k)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                show === k ? "bg-sage text-white dark:text-paper" : "text-muted hover:text-ink"
              }`}
            >
              {t(k, { count: k === "active" ? active.length : done.length })}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="ml-auto h-10 rounded-full bg-sage px-5 text-sm font-semibold text-white dark:text-paper"
        >
          + {t("newProject")}
        </button>
      </div>

      {(error || tasks.error) && (
        <ErrorNote
          message={(error ?? tasks.error)!}
          onClose={() => {
            clearError();
            tasks.clearError();
          }}
        />
      )}

      {creating && (
        <section className="rounded-[var(--radius-card)] border border-dashed border-sage/60 bg-card p-5">
          <h2 className="mb-3 font-semibold">{t("newProject")}</h2>
          <ProjectForm
            submitLabel={t("create")}
            colorIndex={projects.length}
            onCancel={() => setCreating(false)}
            onSubmit={(v) => {
              addProject(v);
              setCreating(false);
              setShow("active");
            }}
          />
        </section>
      )}

      {!loaded || !tasks.loaded ? (
        <p className="text-sm text-muted">{t("loading")}</p>
      ) : list.length === 0 && !creating ? (
        <div className="flex flex-col items-start gap-3 rounded-[var(--radius-card)] border border-dashed border-line p-8">
          <p className="text-muted">{show === "active" ? t("emptyActive") : t("emptyDone")}</p>
          {show === "active" && (
            <button type="button" onClick={() => setCreating(true)} className="rounded-full bg-sage px-4 py-1.5 text-sm font-medium text-white dark:text-paper">
              + {t("newProject")}
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 [&>*]:min-w-0">
          {list.map((p) => (
            <ProjectCard key={p.id} project={p} tasks={tasks.tasks.filter((x) => x.project_id === p.id)} today={today} />
          ))}
        </div>
      )}
    </div>
  );
}

function ProjectCard({ project, tasks, today }: { project: Project; tasks: Task[]; today: DateKey }) {
  const t = useTranslations("Projects");
  const color = projectBg[projectColor(project)];
  const doneCount = tasks.filter((x) => x.done_at).length;
  const next = nextTasks(tasks)[0];
  const days = project.due_date ? daysUntil(project.due_date, today) : null;
  const late = days !== null && days < 0 && project.status === "active";
  const soon = days !== null && days <= 7 && project.status === "active";

  return (
    <Link
      href={`/projects/${project.id}`}
      className="flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-card transition-colors hover:border-sage/60"
    >
      <span className={`h-1.5 ${color}`} />
      <span className="flex flex-1 flex-col gap-2.5 p-5">
        <span className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${color}`} />
          <span className="truncate text-[17px] font-semibold">{project.name}</span>
        </span>
        {project.description && <span className="line-clamp-2 text-sm text-muted">{project.description}</span>}
        <span className="mt-auto flex items-center gap-3 pt-2">
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-sage-tint">
            <span className={`block h-full rounded-full ${color}`} style={{ width: `${tasks.length ? (doneCount / tasks.length) * 100 : 0}%` }} />
          </span>
          <span className="text-sm font-semibold tabular-nums">{tasks.length ? t("progress", { done: doneCount, total: tasks.length }) : ""}</span>
        </span>
        <span className="flex items-center justify-between gap-2 text-xs">
          <span className="min-w-0 truncate text-muted">
            {next
              ? next.date
                ? t("nextDate", { title: next.title, date: formatDate(next.date, { month: "short", day: "numeric" }) })
                : t("next", { title: next.title })
              : t("noTasksYet")}
          </span>
          <span className={`shrink-0 rounded-full bg-paper px-2.5 py-1 font-medium ${late || soon ? "text-clay" : "text-muted"}`}>
            {project.due_date
              ? late
                ? t("overdueBy", { count: -days! })
                : t("dueOn", { date: formatDate(project.due_date, { month: "short", day: "numeric" }) })
              : t("noDue")}
          </span>
        </span>
      </span>
    </Link>
  );
}
