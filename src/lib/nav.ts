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

export function groupForPath(pathname: string) {
  return navGroups.find((g) => g.tabs.some((t) => pathname.startsWith(t.href))) ?? navGroups[0];
}
