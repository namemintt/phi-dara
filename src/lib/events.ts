/** Fired when a task is saved from outside a page's own list (e.g. Quick add). */
export const TASKS_CHANGED = "phi:tasks-changed";

export function notifyTasksChanged() {
  window.dispatchEvent(new Event(TASKS_CHANGED));
}

/** Fired when money is saved from outside the Money page (e.g. Quick add). */
export const MONEY_CHANGED = "phi:money-changed";

export function notifyMoneyChanged() {
  window.dispatchEvent(new Event(MONEY_CHANGED));
}
