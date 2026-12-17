"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { DateKey } from "@/lib/dates";
import {
  ROUTINE_COLORS,
  WEEK_ORDER,
  colorOf,
  routineBg,
  stepRunsOn,
  type Routine,
  type RoutineColor,
  type RoutineStep,
} from "@/lib/selfcare";
import { Check } from "../Check";
import type { SelfCareApi } from "./useSelfCare";

const WEEKDAY_SHORT = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const byOrder = (a: RoutineStep, b: RoutineStep) => a.sort_order - b.sort_order;

export function ColorPicker({ value, onChange }: { value: RoutineColor; onChange: (c: RoutineColor) => void }) {
  const t = useTranslations("SelfCare");
  return (
    <div role="radiogroup" aria-label={t("color")} className="flex gap-1.5">
      {ROUTINE_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={c}
          onClick={() => onChange(c)}
          className={`h-6 w-6 rounded-full ${routineBg[c]} ${value === c ? "ring-2 ring-ink/40 ring-offset-2 ring-offset-card" : ""}`}
        />
      ))}
    </div>
  );
}

/** One routine: a checklist for the chosen day, or an editor for its steps. */
export function RoutineCard({ routine, api, date }: { routine: Routine; api: SelfCareApi; date: DateKey }) {
  const t = useTranslations("SelfCare");
  const steps = api.steps.filter((s) => s.routine_id === routine.id).sort(byOrder);
  const [editing, setEditing] = useState(steps.length === 0);
  const todays = steps.filter((s) => stepRunsOn(s, date));
  const done = todays.filter((s) => api.count("step", s.id, date) > 0).length;
  const color = colorOf(routine);

  return (
    <section className="flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-card">
      <div className={`h-1.5 ${routineBg[color]}`} />
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-center gap-3 px-1">
          <h2 className="min-w-0 flex-1 truncate font-semibold">{routine.name}</h2>
          {!editing && todays.length > 0 && <span className="text-sm text-muted">{done}/{todays.length}</span>}
          <button
            type="button"
            onClick={() => setEditing(!editing)}
            className="rounded-full border border-line px-3 py-1 text-xs font-medium hover:border-sage"
          >
            {editing ? t("done") : t("edit")}
          </button>
        </div>
        {editing ? (
          <RoutineEditor routine={routine} steps={steps} api={api} />
        ) : todays.length ? (
          <ul className="flex flex-col">
            {todays.map((s) => {
              const ticked = api.count("step", s.id, date) > 0;
              return (
                <li key={s.id} className="flex items-start gap-3 rounded-xl px-1 py-2">
                  <span className="pt-0.5">
                    <Check
                      checked={ticked}
                      label={s.name}
                      onChange={() => api.setCount("step", s.id, date, ticked ? 0 : 1)}
                    />
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className={`text-[15px] ${ticked ? "text-muted line-through opacity-70" : ""}`}>{s.name}</span>
                    {s.note && <span className="text-xs text-muted">{s.note}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-1 text-sm text-muted">{steps.length ? t("restDay") : t("noSteps")}</p>
        )}
      </div>
    </section>
  );
}

function RoutineEditor({ routine, steps, api }: { routine: Routine; steps: RoutineStep[]; api: SelfCareApi }) {
  const t = useTranslations("SelfCare");
  const [name, setName] = useState(routine.name);
  const [newStep, setNewStep] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const field = "min-w-0 rounded-lg border border-line bg-paper px-2 py-1 text-sm outline-none focus:border-sage";

  function dropBefore(draggedId: string, target: RoutineStep) {
    const rest = steps.filter((s) => s.id !== draggedId);
    const i = rest.findIndex((s) => s.id === target.id);
    const prev = rest[i - 1];
    const sort_order = prev ? (prev.sort_order + target.sort_order) / 2 : target.sort_order - 1;
    api.updateStep(draggedId, { sort_order });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3 px-1">
        <input
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => name.trim() && name.trim() !== routine.name && api.updateRoutine(routine.id, { name: name.trim() })}
          aria-label={t("routineName")}
          className={`${field} flex-1 basis-40`}
        />
        <ColorPicker value={colorOf(routine)} onChange={(c) => api.updateRoutine(routine.id, { color: c })} />
      </div>

      <ul className="flex flex-col gap-2">
        {steps.map((s) => (
          <li
            key={s.id}
            draggable
            onDragStart={(e) => e.dataTransfer.setData("text/step-id", s.id)}
            onDragOver={(e) => {
              if (!e.dataTransfer.types.includes("text/step-id")) return;
              e.preventDefault();
              setDragOver(s.id);
            }}
            onDragLeave={() => setDragOver(null)}
            onDrop={(e) => {
              setDragOver(null);
              const id = e.dataTransfer.getData("text/step-id");
              if (id && id !== s.id) dropBefore(id, s);
            }}
            className={`flex flex-col gap-2 rounded-xl border bg-paper/60 p-2 ${
              dragOver === s.id ? "border-sage" : "border-line"
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="cursor-grab select-none px-1 text-muted" title={t("dragToReorder")} aria-hidden>
                ⋮⋮
              </span>
              <StepText step={s} api={api} field={field} />
              <button
                type="button"
                onClick={() => api.removeStep(s.id)}
                aria-label={t("deleteStep", { name: s.name })}
                className="rounded-full px-2 text-lg leading-none text-muted hover:text-clay"
              >
                ×
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1 pl-7">
              {WEEK_ORDER.map((d) => {
                const on = s.weekdays.length === 0 || s.weekdays.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      const current = s.weekdays.length ? s.weekdays : WEEK_ORDER;
                      const next = on ? current.filter((x) => x !== d) : [...current, d];
                      if (next.length === 0) return; // keep at least one day
                      api.updateStep(s.id, { weekdays: next.length === 7 ? [] : next.sort() });
                    }}
                    className={`h-7 w-8 rounded-full text-[11px] font-medium ${
                      on ? "bg-sage-tint text-sage" : "border border-line text-muted"
                    }`}
                  >
                    {WEEKDAY_SHORT[d]}
                  </button>
                );
              })}
              <span className="ml-1 text-xs text-muted">{s.weekdays.length === 0 ? t("everyDay") : ""}</span>
            </div>
          </li>
        ))}
      </ul>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!newStep.trim()) return;
          api.addStep(routine.id, newStep.trim().slice(0, 120), null, []);
          setNewStep("");
        }}
        className="flex gap-2"
      >
        <input
          value={newStep}
          onChange={(e) => setNewStep(e.target.value)}
          placeholder={t("addStep")}
          aria-label={t("addStep")}
          className={`${field} flex-1 py-1.5`}
        />
        <button
          type="submit"
          disabled={!newStep.trim()}
          className="rounded-full bg-sage px-3 py-1 text-sm font-medium text-white disabled:opacity-40 dark:text-paper"
        >
          {t("add")}
        </button>
      </form>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => (confirmDelete ? api.removeRoutine(routine.id) : setConfirmDelete(true))}
          className="rounded-full px-3 py-1 text-xs font-medium text-clay hover:bg-clay/10"
        >
          {confirmDelete ? t("confirmDeleteRoutine") : t("deleteRoutine")}
        </button>
      </div>
    </div>
  );
}

/** Step name and note, saved when the field loses focus. */
function StepText({ step, api, field }: { step: RoutineStep; api: SelfCareApi; field: string }) {
  const t = useTranslations("SelfCare");
  const [name, setName] = useState(step.name);
  const [note, setNote] = useState(step.note ?? "");
  return (
    <div className="flex min-w-0 flex-1 flex-wrap gap-2">
      <input
        value={name}
        maxLength={120}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => name.trim() && name.trim() !== step.name && api.updateStep(step.id, { name: name.trim() })}
        aria-label={t("stepName")}
        className={`${field} flex-1 basis-32`}
      />
      <input
        value={note}
        maxLength={120}
        onChange={(e) => setNote(e.target.value)}
        onBlur={() => note.trim() !== (step.note ?? "") && api.updateStep(step.id, { note: note.trim() || null })}
        placeholder={t("notePlaceholder")}
        aria-label={t("note")}
        className={`${field} flex-1 basis-32`}
      />
    </div>
  );
}
