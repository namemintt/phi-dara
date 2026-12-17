"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { DateKey } from "@/lib/dates";
import type { Priority } from "@/lib/tasks";
import { PlusIcon } from "../icons";
import { PriorityPicker } from "./PriorityPicker";
import type { NewTask } from "./useTasks";

/** Type a title and press Enter. Time and priority are optional. */
export function AddTaskForm({
  date,
  onAdd,
  compact = false,
  inputId,
}: {
  date: DateKey;
  onAdd: (t: NewTask) => void;
  compact?: boolean;
  inputId?: string;
}) {
  const t = useTranslations("Tasks");
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("");
  const [priority, setPriority] = useState<Priority>("none");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    onAdd({ title: clean.slice(0, 500), date, time: time || null, priority });
    setTitle("");
    setTime("");
    setPriority("none");
  }

  return (
    <form
      onSubmit={submit}
      className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-card px-3 py-2 focus-within:border-sage"
    >
      <PlusIcon size={16} />
      <input
        id={inputId}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={t("addPlaceholder")}
        aria-label={t("addPlaceholder")}
        className="min-w-0 flex-1 basis-48 bg-transparent py-1 text-[15px] outline-none placeholder:text-muted"
      />
      {!compact && (
        <>
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            aria-label={t("time")}
            className="rounded-lg border border-line bg-paper px-2 py-1 text-sm text-ink-soft"
          />
          <PriorityPicker value={priority} onChange={setPriority} />
        </>
      )}
      <button
        type="submit"
        disabled={!title.trim()}
        className="rounded-full bg-sage px-3 py-1 text-sm font-medium text-white disabled:opacity-40 dark:text-paper"
      >
        {t("add")}
      </button>
    </form>
  );
}
