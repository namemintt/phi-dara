"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { DateKey } from "@/lib/dates";

/**
 * A short label for the day, e.g. "Skin rest day". Saved on blur or Enter.
 * Give it key={date} so the draft resets when the day changes.
 */
export function DayTheme({ value, onSave }: { date: DateKey; value: string; onSave: (v: string) => void }) {
  const t = useTranslations("SelfCare");
  const [draft, setDraft] = useState(value);
  const commit = () => draft.trim() !== value && onSave(draft);
  return (
    <label className="flex items-center gap-2 rounded-full border border-dashed border-line px-4 py-1.5 text-sm focus-within:border-sage">
      <span className="text-moon" aria-hidden>
        ✦
      </span>
      <span className="sr-only">{t("themeLabel")}</span>
      <input
        value={draft}
        maxLength={80}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
        placeholder={t("themePlaceholder")}
        className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted"
      />
    </label>
  );
}
