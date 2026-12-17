import type { DateKey } from "./dates";
import { ROUTINE_COLORS, routineBg, type RoutineColor } from "./selfcare";

export type Project = {
  id: string;
  name: string;
  color: string | null;
  description: string | null;
  due_date: DateKey | null;
  status: "active" | "done";
  sort_order: number;
};

export const PROJECT_COLUMNS = "id, name, color, description, due_date, status, sort_order";

// Projects share the routine palette.
export const PROJECT_COLORS = ROUTINE_COLORS;
export type ProjectColor = RoutineColor;
export const projectBg = routineBg;
export const projectColor = (p: Pick<Project, "color">): ProjectColor =>
  (ROUTINE_COLORS as readonly string[]).includes(p.color ?? "") ? (p.color as ProjectColor) : "blue";
