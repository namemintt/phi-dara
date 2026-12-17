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

/** Fired when a social post is saved from outside the Social pages (e.g. Quick add). */
export const SOCIAL_CHANGED = "phi:social-changed";

export function notifySocialChanged() {
  window.dispatchEvent(new Event(SOCIAL_CHANGED));
}

/** Fired by the Social pages after a post is saved, so Today, Calendar and the bell catch up. */
export const OTHER_VIEWS = "phi:social-posts-saved";
