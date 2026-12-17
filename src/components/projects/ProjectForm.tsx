"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { ColorPicker } from "../selfcare/RoutineCard";
import { PROJECT_COLORS, projectColor, type Project, type ProjectColor } from "@/lib/projects";

export type ProjectInput = { name: string; color: ProjectColor; description: string | null; due_date: string | null };

/** Name, about, due date and colour. Used to create and to edit. */
export function ProjectForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
  colorIndex = 0,
}: {
  initial?: Project;
  submitLabel: string;
  onSubmit: (v: ProjectInput) => void;
  onCancel?: () => void;
  colorIndex?: number;
}) {
  const t = useTranslations("Projects");
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [due, setDue] = useState(initial?.due_date ?? "");
  const [color, setColor] = useState<ProjectColor>(
    initial ? projectColor(initial) : PROJECT_COLORS[colorIndex % PROJECT_COLORS.length],
  );
  const field = "rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-sage";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        onSubmit({
          name: name.trim().slice(0, 80),
          color,
          description: description.trim().slice(0, 1000) || null,
          due_date: due || null,
        });
      }}
      className="flex flex-col gap-3"
    >
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">{t("name")}</span>
        <input autoFocus value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder={t("namePlaceholder")} className={`${field} text-[15px]`} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">{t("description")}</span>
        <textarea
          value={description}
          maxLength={1000}
          rows={2}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t("descriptionPlaceholder")}
          className={`${field} resize-y`}
        />
      </label>
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">{t("dueDate")}</span>
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className={field} />
        </label>
        <div className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">{t("color")}</span>
          <ColorPicker value={color} onChange={setColor} />
        </div>
      </div>
      <div className="flex items-center gap-2 pt-1">
        <button
          type="submit"
          disabled={!name.trim()}
          className="rounded-full bg-sage px-4 py-1.5 text-sm font-medium text-white disabled:opacity-40 dark:text-paper"
        >
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="px-3 text-sm text-muted hover:text-ink">
            {t("cancel")}
          </button>
        )}
      </div>
    </form>
  );
}
