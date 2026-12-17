"use client";

// One sync at a time per task, so quick edits can't create two Google events.
const queue = new Map<string, Promise<unknown>>();

/** Updates (or with remove, deletes) a task's copy in Google Calendar. Resolves to an error code or null. */
export function pushTask(taskId: string, remove = false): Promise<string | null> {
  const run = async () => {
    try {
      const res = await fetch("/api/google/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId, remove, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      });
      if (res.ok) return null;
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return body.error ?? "google";
    } catch {
      return "google";
    }
  };
  const next = (queue.get(taskId) ?? Promise.resolve()).then(run, run);
  queue.set(taskId, next);
  next.finally(() => queue.get(taskId) === next && queue.delete(taskId));
  return next;
}

/** Fields that change what the Google copy looks like. */
export const PUSHED_FIELDS = ["title", "date", "time", "done_at", "google_sync"] as const;
