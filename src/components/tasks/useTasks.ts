"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { DateKey } from "@/lib/dates";
import { TASKS_CHANGED } from "@/lib/events";
import { PUSHED_FIELDS, pushTask } from "@/lib/google/client";
import { TASK_COLUMNS, sortOrderFor, type Priority, type Task } from "@/lib/tasks";

export type NewTask = {
  title: string;
  date: DateKey | null;
  time: string | null;
  priority: Priority;
  project_id?: string | null;
  google_sync?: boolean;
};
export type TaskPatch = Partial<
  Pick<Task, "title" | "date" | "time" | "priority" | "done_at" | "sort_order" | "project_id" | "google_sync">
>;

/**
 * Loads the tasks dated between `from` and `to` (inclusive), plus every
 * unfinished task before `overdueBefore`, and keeps them in sync with
 * Supabase. With `projects` set, loads the tasks of that project (or of
 * every project, "all") instead. Changes show on screen at once and are
 * saved in the background.
 */
export function useTasks(
  from: DateKey | null,
  to: DateKey | null,
  overdueBefore: DateKey | null,
  projects?: string | "all",
) {
  const supabase = useMemo(() => createClient(), []);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!projects && (!from || !to)) return;
    let cancelled = false;
    const base = supabase.from("tasks").select(TASK_COLUMNS);
    const inRange = projects
      ? projects === "all"
        ? base.not("project_id", "is", null)
        : base.eq("project_id", projects)
      : base.gte("date", from!).lte("date", to!);
    const overdue = overdueBefore && !projects
      ? supabase.from("tasks").select(TASK_COLUMNS).lt("date", overdueBefore).is("done_at", null)
      : null;
    Promise.all([inRange, overdue]).then(([a, b]) => {
      if (cancelled) return;
      const err = a.error ?? b?.error;
      if (err) {
        setError(err.message);
        return;
      }
      const byId = new Map<string, Task>();
      for (const t of [...(a.data ?? []), ...(b?.data ?? [])] as Task[]) byId.set(t.id, t);
      setTasks([...byId.values()]);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [supabase, from, to, overdueBefore, projects, reloadKey]);

  // Reload when a task is added elsewhere, such as from Quick add.
  useEffect(() => {
    const reload = () => setReloadKey((k) => k + 1);
    window.addEventListener(TASKS_CHANGED, reload);
    return () => window.removeEventListener(TASKS_CHANGED, reload);
  }, []);

  const failed = useCallback((message: string) => {
    setError(message);
    setReloadKey((k) => k + 1); // put the screen back to what is saved
  }, []);

  // Keeps the Google copy in step; a failure only shows a note, the task is saved.
  const push = useCallback((id: string, remove = false) => {
    pushTask(id, remove).then((err) => {
      if (err) setError(googleMessage(err));
    });
  }, []);

  const add = useCallback(
    async (input: NewTask) => {
      const sameDay = tasks.filter((t) => t.date === input.date);
      const task: Task = {
        id: crypto.randomUUID(),
        title: input.title,
        date: input.date,
        time: input.time,
        priority: input.priority,
        done_at: null,
        sort_order: sortOrderFor(input.priority, sameDay),
        project_id: input.project_id ?? null,
        google_sync: input.google_sync ?? false,
      };
      setTasks((list) => [...list, task]);
      const { error } = await supabase.from("tasks").insert(task);
      if (error) failed(error.message);
      else if (task.google_sync) push(task.id);
    },
    [supabase, tasks, failed, push],
  );

  const update = useCallback(
    async (id: string, patch: TaskPatch) => {
      const before = tasks.find((t) => t.id === id);
      setTasks((list) => list.map((t) => (t.id === id ? { ...t, ...patch } : t)));
      const { error } = await supabase.from("tasks").update(patch).eq("id", id);
      if (error) failed(error.message);
      else if ((before?.google_sync || patch.google_sync !== undefined) && PUSHED_FIELDS.some((f) => f in patch)) push(id);
    },
    [supabase, tasks, failed, push],
  );

  /** Moves tasks to another day, placing each by its priority. */
  const moveTo = useCallback(
    async (ids: string[], date: DateKey | null) => {
      let placed = tasks.filter((t) => t.date === date && !ids.includes(t.id));
      const patches = ids.flatMap((id) => {
        const t = tasks.find((x) => x.id === id);
        if (!t) return [];
        const sort_order = sortOrderFor(t.priority, placed);
        placed = [...placed, { ...t, date, sort_order }];
        return [{ id, date, sort_order }];
      });
      setTasks((list) =>
        list.map((t) => {
          const p = patches.find((x) => x.id === t.id);
          return p ? { ...t, date: p.date, sort_order: p.sort_order } : t;
        }),
      );
      const results = await Promise.all(
        patches.map((p) =>
          supabase.from("tasks").update({ date: p.date, sort_order: p.sort_order }).eq("id", p.id),
        ),
      );
      const err = results.find((r) => r.error)?.error;
      if (err) failed(err.message);
      else for (const p of patches) if (tasks.find((t) => t.id === p.id)?.google_sync) push(p.id);
    },
    [supabase, tasks, failed, push],
  );

  const toggle = useCallback(
    (task: Task) => update(task.id, { done_at: task.done_at ? null : new Date().toISOString() }),
    [update],
  );

  const remove = useCallback(
    async (id: string) => {
      const task = tasks.find((t) => t.id === id);
      setTasks((list) => list.filter((t) => t.id !== id));
      // Delete the Google copy first, while the task still says which event it is.
      if (task?.google_sync) {
        const err = await pushTask(id, true);
        if (err) setError(googleMessage(err));
      }
      const { error } = await supabase.from("tasks").delete().eq("id", id);
      if (error) failed(error.message);
    },
    [supabase, tasks, failed],
  );

  return { tasks, loaded, error, clearError: () => setError(null), add, update, moveTo, toggle, remove };
}

export type TasksApi = ReturnType<typeof useTasks>;

function googleMessage(code: string) {
  if (code === "nowrite" || code === "reconnect")
    return "Saved, but Google Calendar needs permission again. Open Settings to allow adding tasks.";
  return "Saved, but Google Calendar couldn't be updated. It will update next time you edit the task.";
}
