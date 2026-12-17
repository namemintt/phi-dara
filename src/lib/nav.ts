import type { SectionKey } from "./profile";

export type NavGroup = {
  key: "day" | "selfCare";
  tabs: { key: "today" | "tasks" | "calendar" | "routines" | "habits"; href: string; phase: string }[];
};

export const navGroups: NavGroup[] = [
  {
    key: "day",
    tabs: [
      { key: "today", href: "/today", phase: "Phase 3" },
      { key: "tasks", href: "/tasks", phase: "Phase 1" },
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
      tabs: g.tabs.filter((t) => t.key === "today" || enabled.includes(t.key as SectionKey)),
    }))
    .filter((g) => g.tabs.length > 0);
}
