import type { DateKey } from "@/lib/dates";
import { stepRunsOn } from "@/lib/selfcare";
import type { SelfCareApi } from "./useSelfCare";

/** Self-care progress for one day: scheduled steps plus every habit. */
export function selfCareProgress(api: SelfCareApi, date: DateKey, only?: "steps" | "habits") {
  let done = 0;
  let total = 0;
  if (only !== "habits") {
    for (const s of api.steps) {
      if (!stepRunsOn(s, date)) continue;
      total++;
      if (api.count("step", s.id, date) > 0) done++;
    }
  }
  if (only !== "steps") {
    for (const h of api.habits) {
      total++;
      if (api.count("habit", h.id, date) >= h.target_per_day) done++;
    }
  }
  return { done, total };
}
