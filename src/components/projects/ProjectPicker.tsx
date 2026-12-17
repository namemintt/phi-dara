"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { PROJECT_COLORS, projectBg, projectColor } from "@/lib/projects";
import { useProjects } from "./ProjectsProvider";

/**
 * A small button that opens a list of active projects, with a search box
 * that can also create a new project from what was typed.
 */
export function ProjectPicker({ value, onChange }: { value: string | null; onChange: (id: string | null) => void }) {
  const t = useTranslations("Projects");
  const { projects, addProject } = useProjects();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const listId = useId();
  const current = projects.find((p) => p.id === value) ?? null;
  const active = projects.filter((p) => p.status === "active" || p.id === value);
  const q = query.trim().toLowerCase();
  const shown = q ? active.filter((p) => p.name.toLowerCase().includes(q)) : active;
  const exact = active.some((p) => p.name.toLowerCase() === q);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  function pick(id: string | null) {
    onChange(id);
    setOpen(false);
    setQuery("");
  }

  const item = "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-paper";
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen(!open)}
        className={`flex h-8 max-w-48 items-center gap-1.5 rounded-full border px-3 text-sm ${
          current ? "border-sage/60" : "border-line text-muted"
        } hover:border-sage`}
      >
        {current ? (
          <span className={`h-2 w-2 shrink-0 rounded-full ${projectBg[projectColor(current)]}`} />
        ) : (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M3 7h6l2 2h10v10H3z" />
          </svg>
        )}
        <span className="truncate">{current ? current.name : t("project")}</span>
        <span aria-hidden className="text-xs">▾</span>
      </button>
      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label={t("project")}
          className="absolute right-0 z-30 mt-1 flex w-64 flex-col gap-0.5 rounded-xl border border-line bg-card p-1.5 shadow-lg shadow-ink/5"
        >
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setOpen(false);
              if (e.key === "Enter") {
                e.preventDefault();
                if (shown[0] && (exact || !q)) pick(shown[0].id);
                else if (q) pick(addProject({ name: query.trim().slice(0, 80), color: PROJECT_COLORS[projects.length % PROJECT_COLORS.length] }));
              }
            }}
            placeholder={t("findOrCreate")}
            aria-label={t("findOrCreate")}
            className="mb-1 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-sm outline-none focus:border-sage"
          />
          <button type="button" role="option" aria-selected={value === null} onClick={() => pick(null)} className={`${item} text-muted`}>
            <span className="h-2 w-2 rounded-full border border-muted" />
            {t("noProject")}
          </button>
          {shown.map((p) => (
            <button
              key={p.id}
              type="button"
              role="option"
              aria-selected={p.id === value}
              onClick={() => pick(p.id)}
              className={`${item} ${p.id === value ? "bg-sage-tint" : ""}`}
            >
              <span className={`h-2 w-2 shrink-0 rounded-full ${projectBg[projectColor(p)]}`} />
              <span className="flex-1 truncate">{p.name}</span>
              {p.id === value && <span className="text-sage">✓</span>}
            </button>
          ))}
          {q && !exact && (
            <button
              type="button"
              onClick={() => pick(addProject({ name: query.trim().slice(0, 80), color: PROJECT_COLORS[projects.length % PROJECT_COLORS.length] }))}
              className={`${item} border-t border-line font-medium text-sage`}
            >
              + {t("createNamed", { name: query.trim() })}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** A soft tag naming a task's project; links to the project page. */
export function ProjectTag({ projectId }: { projectId: string | null }) {
  const { projects } = useProjects();
  const p = projects.find((x) => x.id === projectId);
  if (!p) return null;
  return (
    <Link
      href={`/projects/${p.id}`}
      onClick={(e) => e.stopPropagation()}
      className="flex min-w-0 max-w-36 items-center gap-1.5 rounded-full bg-paper px-2 py-0.5 text-xs text-ink-soft hover:bg-sage-tint"
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${projectBg[projectColor(p)]}`} />
      <span className="truncate">{p.name}</span>
    </Link>
  );
}
