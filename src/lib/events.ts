/** Fired when a task is saved from outside a page's own list (e.g. Quick add). */
export const TASKS_CHANGED = "phi:tasks-changed";

export function notifyTasksChanged() {
  window.dispatchEvent(new Event(TASKS_CHANGED));
}
