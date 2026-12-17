import type { SectionKey } from "./profile";

export type NavGroup = {
  key: "day" | "selfCare" | "moneyGoals";
  tabs: { key: "today" | "tasks" | "projects" | "calendar" | "routines" | "habits" | "money" | "goals"; href: string; phase: string }[];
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
];

export function groupForPath(pathname: string, groups: NavGroup[] = navGroups) {
  return groups.find((g) => g.tabs.some((t) => pathname.startsWith(t.href))) ?? groups[0];
}

/** Keeps only the tabs the person turned on (Today is always shown). */
export function visibleGroups(enabled: SectionKey[] | null) {
  if (!enabled) return navGroups;
  return navGroups
    .map((g) => ({
      ...g,
      // Projects come with Tasks.
      tabs: g.tabs.filter(
        (t) => t.key === "today" || enabled.includes((t.key === "projects" ? "tasks" : t.key) as SectionKey),
      ),
    }))
    .filter((g) => g.tabs.length > 0);
}
