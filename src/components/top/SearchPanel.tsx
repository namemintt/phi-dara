"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { SearchIcon } from "../icons";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/dates";
import { PROJECT_COLUMNS, projectBg, projectColor, type Project } from "@/lib/projects";
import { TASK_COLUMNS, priorityBg, type Task } from "@/lib/tasks";
import { Modal } from "./Modal";

/** Escapes the characters that mean "anything" in a LIKE pattern. */
export function likePattern(q: string) {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/** Where a search result opens. */
export function taskHref(task: Pick<Task, "date" | "project_id">) {
  if (task.date) return `/tasks?date=${task.date}`;
  return task.project_id ? `/projects/${task.project_id}` : "/tasks";
}

/** The magnifier at the top: find tasks and projects by name. Press / to open. */
export function SearchPanel({ className }: { className: string }) {
  const nav = useTranslations("Nav");
  const t = useTranslations("Search");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable=true]")) return;
      if (e.key === "/" || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) {
        e.preventDefault();
        setOpen(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <button aria-label={nav("search")} title="/" className={className} onClick={() => setOpen(true)}>
        <SearchIcon />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} label={t("title")} align="top">
        {open && <SearchBody onPick={() => setOpen(false)} />}
      </Modal>
    </>
  );
}

function SearchBody({ onPick }: { onPick: () => void }) {
  const t = useTranslations("Search");
  const supabase = useMemo(() => createClient(), []);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ q: string; tasks: Task[]; projects: Project[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const q = query.trim();

  useEffect(() => {
    if (q.length < 2) return;
    let cancelled = false;
    const id = setTimeout(async () => {
      const pattern = likePattern(q);
      const [a, b] = await Promise.all([
        supabase.from("tasks").select(TASK_COLUMNS).ilike("title", pattern).order("date", { ascending: false }).limit(8),
        supabase.from("projects").select(PROJECT_COLUMNS).ilike("name", pattern).limit(5),
      ]);
      if (cancelled) return;
      const err = a.error ?? b.error;
      setError(err ? err.message : null);
      setResult({ q, tasks: (a.data ?? []) as Task[], projects: (b.data ?? []) as Project[] });
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [q, supabase]);

  const shown = q.length >= 2 && result ? result : null;
  const searching = q.length >= 2 && result?.q !== q;
  const empty = shown && !searching && shown.tasks.length === 0 && shown.projects.length === 0;

  return (
    <div className="flex flex-col gap-4">
      <label className="flex items-center gap-3 rounded-2xl border border-line bg-paper px-4 py-3 focus-within:border-sage">
        <SearchIcon />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("placeholder")}
          aria-label={t("placeholder")}
          className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted"
        />
      </label>
      {q.length < 2 && <p className="px-1 text-sm text-muted">{t("hint")}</p>}
      {searching && <p className="px-1 text-sm text-muted">{t("searching")}</p>}
      {error && <p className="px-1 text-sm text-clay">{error}</p>}
      {empty && <p className="px-1 text-sm text-muted">{t("none", { q })}</p>}

      {shown && shown.projects.length > 0 && (
        <section>
          <h3 className="px-1 pb-1 text-xs font-semibold uppercase tracking-wider text-muted">{t("projects")}</h3>
          <ul>
            {shown.projects.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/projects/${p.id}`}
                  onClick={onPick}
                  className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-sage-tint"
                >
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${projectBg[projectColor(p)]}`} />
                  <span className="truncate">{p.name}</span>
                  {p.status === "done" && <span className="ml-auto text-xs text-muted">{t("done")}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {shown && shown.tasks.length > 0 && (
        <section>
          <h3 className="px-1 pb-1 text-xs font-semibold uppercase tracking-wider text-muted">{t("tasks")}</h3>
          <ul>
            {shown.tasks.map((task) => (
              <li key={task.id}>
                <Link
                  href={taskHref(task)}
                  onClick={onPick}
                  className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-sage-tint"
                >
                  <span className={`h-2 w-2 shrink-0 rounded-full ${priorityBg[task.priority]}`} />
                  <span className={`min-w-0 flex-1 truncate ${task.done_at ? "text-muted line-through" : ""}`}>
                    {task.title}
                  </span>
                  <span className="shrink-0 text-xs text-muted">
                    {task.date ? formatDate(task.date, { month: "short", day: "numeric" }) : t("noDate")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
