"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { ColorPicker, RoutineCard } from "@/components/selfcare/RoutineCard";
import { SelfCareFrame } from "@/components/selfcare/SelfCareFrame";
import type { SelfCareApi } from "@/components/selfcare/useSelfCare";
import { ROUTINE_COLORS, type RoutineColor } from "@/lib/selfcare";

export function RoutinesView() {
  return (
    <SelfCareFrame kind="steps" historyDays={0}>
      {(api, selected) => (
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 2xl:grid-cols-3 [&>*]:min-w-0">
          {api.routines.map((r) => (
            <RoutineCard key={r.id} routine={r} api={api} date={selected} />
          ))}
          <NewRoutine api={api} />
        </div>
      )}
    </SelfCareFrame>
  );
}

function NewRoutine({ api }: { api: SelfCareApi }) {
  const t = useTranslations("SelfCare");
  const ideas = t.raw("routineIdeas") as string[];
  const [open, setOpen] = useState(api.routines.length === 0);
  const [name, setName] = useState("");
  const [color, setColor] = useState<RoutineColor>(ROUTINE_COLORS[api.routines.length % ROUTINE_COLORS.length]);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-28 items-center justify-center rounded-[var(--radius-card)] border border-dashed border-line text-sm font-medium text-muted hover:border-sage hover:text-sage"
      >
        + {t("newRoutine")}
      </button>
    );
  }

  function create(value: string) {
    const clean = value.trim().slice(0, 60);
    if (!clean) return;
    api.addRoutine(clean, color);
    setName("");
    setColor(ROUTINE_COLORS[(api.routines.length + 1) % ROUTINE_COLORS.length]);
    setOpen(false);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        create(name);
      }}
      className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-dashed border-sage/60 bg-card p-4"
    >
      <h2 className="font-semibold">{t("newRoutine")}</h2>
      {api.routines.length === 0 && <p className="text-sm text-muted">{t("routinesIntro")}</p>}
      <input
        autoFocus
        value={name}
        maxLength={60}
        onChange={(e) => setName(e.target.value)}
        placeholder={t("routineNamePlaceholder")}
        aria-label={t("routineName")}
        className="rounded-lg border border-line bg-paper px-3 py-2 text-[15px] outline-none focus:border-sage"
      />
      <div className="flex flex-wrap gap-1.5">
        {ideas.map((idea) => (
          <button
            key={idea}
            type="button"
            onClick={() => create(idea)}
            className="rounded-full border border-line px-3 py-1 text-xs hover:border-sage hover:text-sage"
          >
            {idea}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ColorPicker value={color} onChange={setColor} />
        <div className="flex gap-2">
          {api.routines.length > 0 && (
            <button type="button" onClick={() => setOpen(false)} className="px-3 text-sm text-muted hover:text-ink">
              {t("cancel")}
            </button>
          )}
          <button
            type="submit"
            disabled={!name.trim()}
            className="rounded-full bg-sage px-4 py-1.5 text-sm font-medium text-white disabled:opacity-40 dark:text-paper"
          >
            {t("create")}
          </button>
        </div>
      </div>
    </form>
  );
}
