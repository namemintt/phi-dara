"use client";

import { useTranslations } from "next-intl";
import { PRIORITIES, priorityBg, type Priority } from "@/lib/tasks";

/** Four small dots: high, medium, low, none. */
export function PriorityPicker({ value, onChange }: { value: Priority; onChange: (p: Priority) => void }) {
  const t = useTranslations("Tasks");
  return (
    <div role="radiogroup" aria-label={t("priority")} className="flex items-center gap-1">
      {PRIORITIES.map((p) => (
        <button
          key={p}
          type="button"
          role="radio"
          aria-checked={value === p}
          title={t(`prio.${p}`)}
          onClick={() => onChange(p)}
          className={`flex h-7 w-7 items-center justify-center rounded-full border ${
            value === p ? "border-ink/40 bg-paper" : "border-transparent hover:bg-paper"
          }`}
        >
          <span className={`h-2.5 w-2.5 rounded-full ${priorityBg[p]}`} />
          <span className="sr-only">{t(`prio.${p}`)}</span>
        </button>
      ))}
    </div>
  );
}
