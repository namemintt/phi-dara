import type { SectionKey } from "./profile";

export type NavGroup = {
  key: "day" | "selfCare" | "moneyGoals" | "social" | "trips";
  tabs: { key: "today" | "tasks" | "projects" | "calendar" | "routines" | "habits" | "money" | "goals" | "socialPlan" | "socialFeed" | "socialStats" | "trips"; href: string; phase: string }[];
};

export const navGroups: NavGroup[] = [
  {
    key: "day",
    tabs: [
      { key: "today", href: "/today", phase: "Phase 3" },
      { key: "tasks", href: "/tasks", phase: "Phase 1" },
      { key: "projects", href: "/projects", phase: "Projects" },
      { key: "calendar", href: "/calendar", phase: "Phase 1" },
    ],
  },
  {
    key: "selfCare",
    tabs: [
      { key: "routines", href: "/routines", phase: "Phase 2" },
      { key: "habits", href: "/habits", phase: "Phase 2" },
    ],
  },
  {
    key: "moneyGoals",
    tabs: [
      { key: "money", href: "/money", phase: "Phase 5" },
      { key: "goals", href: "/goals", phase: "Phase 5" },
    ],
  },
  {
    key: "social",
    tabs: [
      { key: "socialPlan", href: "/social/plan", phase: "Phase 6" },
      { key: "socialFeed", href: "/social/feed", phase: "Phase 6" },
      { key: "socialStats", href: "/social/stats", phase: "Phase 6" },
    ],
  },
  {
    key: "trips",
    tabs: [{ key: "trips", href: "/trips", phase: "Phase 7" }],
  },
];

/** "/trips/<id>/itinerary" → the trip id, for the trip's own tabs. */
export function tripIdFromPath(pathname: string): string | null {
  const m = /^\/trips\/([0-9a-f-]{36})(?:\/|$)/.exec(pathname);
  return m ? m[1] : null;
}

/** The on/off section a tab belongs to. */
function sectionOf(tab: NavGroup["tabs"][number]["key"]): string {
  if (tab === "projects") return "tasks"; // Projects come with Tasks.
  if (tab.startsWith("social")) return "social";
  return tab;
}

export function groupForPath(pathname: string, groups: NavGroup[] = navGroups) {
  return groups.find((g) => g.tabs.some((t) => pathname.startsWith(t.href))) ?? groups[0];
}

/** Keeps only the tabs the person turned on (Today is always shown). */
export function visibleGroups(enabled: SectionKey[] | null) {
  if (!enabled) return navGroups;
  return navGroups
    .map((g) => ({
      ...g,
      tabs: g.tabs.filter((t) => t.key === "today" || enabled.includes(sectionOf(t.key) as SectionKey)),
    }))
    .filter((g) => g.tabs.length > 0);
}
