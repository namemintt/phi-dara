"use client";

import { useTranslations } from "next-intl";
import { useGoogleStatus } from "./useGoogleStatus";

/** "Add to Google Calendar" switch for one task. Hidden until Google allows adding. */
export function GoogleSyncToggle({
  checked,
  onChange,
  hasDate,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  hasDate: boolean;
}) {
  const t = useTranslations("Google");
  const status = useGoogleStatus();
  if (!status?.canWrite) return null;
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-soft">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-[var(--work)]"
      />
      <span className="h-3 w-3 shrink-0 rounded-[4px] border-2 border-work" aria-hidden />
      {t("addToGoogle")}
      {checked && !hasDate && <span className="text-xs text-muted">{t("needsDate")}</span>}
    </label>
  );
}
