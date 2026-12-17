export type SectionKey = "tasks" | "calendar" | "routines" | "habits";

export const ALL_SECTIONS: SectionKey[] = ["tasks", "calendar", "routines", "habits"];

export type Reminders = {
  timed: boolean;
  missed: boolean;
  morningSummary: boolean;
  morningTime: string; // "HH:MM", 24-hour
};

export type Profile = {
  id: string;
  name: string | null;
  locale: "en" | "th";
  sections: SectionKey[];
  reminders: Reminders;
  onboarded_at: string | null;
};
