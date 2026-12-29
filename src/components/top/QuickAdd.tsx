"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { PlusIcon } from "../icons";
import { ProjectPicker } from "../projects/ProjectPicker";
import { useProjects } from "../projects/ProjectsProvider";
import { PriorityPicker } from "../tasks/PriorityPicker";
import { createClient } from "@/lib/supabase/client";
import { formatDate, toKey, type DateKey } from "@/lib/dates";
import { notifyTasksChanged } from "@/lib/events";
import { TASK_COLUMNS, sortOrderFor, type Priority, type Task } from "@/lib/tasks";
import { Modal } from "./Modal";
import { GoogleSyncToggle } from "../google/GoogleSyncToggle";
import { pushTask } from "@/lib/google/client";
import { formatBaht } from "@/lib/money";
import { useProfile } from "../ProfileProvider";
import { EntryForm } from "../money/EntryForm";
import { useAccounts } from "../money/useAccounts";
import { useMoney } from "../money/useMoney";
import { QuickPost } from "../social/QuickPost";

const field = "rounded-xl border border-line bg-paper px-3 py-2 text-[15px] outline-none focus:border-sage";

/** The + button at the top: add a task to any day, from any page. */
export function QuickAdd({ className }: { className: string }) {
  const t = useTranslations("QuickAdd");
  const nav = useTranslations("Nav");
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  // N opens Quick add, unless you're typing somewhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (el.closest("input, textarea, select, [contenteditable=true]")) return;
      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        setOpen(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!done) return;
    const id = setTimeout(() => setDone(null), 2500);
    return () => clearTimeout(id);
  }, [done]);

  return (
    <>
      <button aria-label={nav("quickAdd")} title={t("shortcut")} className={className} onClick={() => setOpen(true)}>
        <PlusIcon />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} label={t("title")}>
        {open && (
          <QuickAddTabs
            onClose={() => setOpen(false)}
            onDone={(msg) => {
              setOpen(false);
              setDone(msg);
            }}
          />
        )}
      </Modal>
      {done && (
        <p
          role="status"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink px-4 py-2 text-sm text-paper shadow-lg sm:bottom-6"
        >
          {done}
        </p>
      )}
    </>
  );
}

/** Task, money or a post: extra tabs show only when their section is on. */
function QuickAddTabs({ onClose, onDone }: { onClose: () => void; onDone: (msg: string) => void }) {
  const t = useTranslations("QuickAdd");
  const sections = useProfile()?.sections;
  const tabs = (["task", "money", "post"] as const).filter(
    (k) => k === "task" || !sections || sections.includes(k === "money" ? "money" : "social"),
  );
  const [tab, setTab] = useState<"task" | "money" | "post">("task");
  const label = { task: "tabTask", money: "tabMoney", post: "tabPost" } as const;
  return (
    <div className="flex flex-col gap-4">
      {tabs.length > 1 && (
        <div role="tablist" className="flex self-start rounded-full bg-paper p-0.5">
          {tabs.map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium ${tab === k ? "bg-ink text-paper" : "text-muted hover:text-ink"}`}
            >
              {t(label[k])}
            </button>
          ))}
        </div>
      )}
      {tab === "task" && <QuickAddForm onClose={onClose} onDone={onDone} />}
      {tab === "money" && <QuickMoney onClose={onClose} onDone={onDone} />}
      {tab === "post" && <QuickPost onClose={onClose} onDone={onDone} />}
    </div>
  );
}

function QuickMoney({ onClose, onDone }: { onClose: () => void; onDone: (msg: string) => void }) {
  const t = useTranslations("Money");
  const today = toKey(new Date());
  const money = useMoney(today, today, { seed: true });
  const { cards, wallets } = useAccounts(today, today);
  return (
    <EntryForm
      key={money.loaded ? "ready" : "loading"}
      categories={money.categories}
      cards={cards}
      wallets={wallets}
      defaultDate={today}
      autoFocus
      onCancel={onClose}
      onSave={(e) => {
        money.addEntry(e);
        onDone(t(e.kind === "income" ? "addedIncome" : "addedExpense", { amount: formatBaht(e.amount) }));
      }}
    />
  );
}

function QuickAddForm({ onClose, onDone }: { onClose: () => void; onDone: (msg: string) => void }) {
  const t = useTranslations("QuickAdd");
  const supabase = useMemo(() => createClient(), []);
  const { projects } = useProjects();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState<DateKey | "">(() => toKey(new Date()));
  const [time, setTime] = useState("");
  const [priority, setPriority] = useState<Priority>("none");
  const [projectId, setProjectId] = useState<string | null>(null);
  const [sync, setSync] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const needDate = !date && !projectId;
  const ready = title.trim() && !needDate && !saving;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setSaving(true);
    setError(null);
    const day = date || null;
    // Place it among the tasks already on that day (or in that project).
    const siblings = day
      ? supabase.from("tasks").select(TASK_COLUMNS).eq("date", day)
      : supabase.from("tasks").select(TASK_COLUMNS).eq("project_id", projectId!).is("date", null);
    const { data: same } = await siblings;
    const task: Task = {
      id: crypto.randomUUID(),
      title: title.trim().slice(0, 500),
      date: day,
      time: day && time ? time : null,
      priority,
      done_at: null,
      sort_order: sortOrderFor(priority, (same ?? []) as Task[]),
      project_id: projectId,
      google_sync: sync,
    };
    const { error } = await supabase.from("tasks").insert(task);
    if (error) {
      setSaving(false);
      setError(error.message);
      return;
    }
    if (sync && day) await pushTask(task.id);
    notifyTasksChanged();
    const project = projects.find((p) => p.id === projectId)?.name ?? "";
    onDone(
      day
        ? t("added", { date: formatDate(day, { weekday: "short", month: "short", day: "numeric" }) })
        : t("addedNoDate", { project }),
    );
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-bold tracking-tight">{t("title")}</h2>
        <p className="text-sm text-muted">{t("subtitle")}</p>
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {t("task")}
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t("placeholder")}
          maxLength={500}
          className={`${field} py-3 font-normal`}
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("date")}
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={`${field} font-normal ${needDate ? "border-clay" : ""}`}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("time")}
          <input
            type="time"
            value={time}
            disabled={!date}
            onChange={(e) => setTime(e.target.value)}
            className={`${field} font-normal disabled:opacity-50`}
          />
        </label>
      </div>
      <div className="flex flex-col gap-1.5 text-sm font-medium">
        {t("priority")}
        <div className="font-normal">
          <PriorityPicker value={priority} onChange={setPriority} />
        </div>
      </div>
      <div className="flex flex-col gap-1.5 text-sm font-medium">
        {t("project")}
        <div className="font-normal">
          <ProjectPicker value={projectId} onChange={setProjectId} />
        </div>
      </div>
      <GoogleSyncToggle checked={sync} onChange={setSync} hasDate={Boolean(date)} />
      {needDate && <NeedDate />}
      {error && <p className="text-sm text-clay">{error}</p>}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onClose} className="rounded-full px-4 py-2.5 font-medium text-ink-soft hover:text-ink">
          {t("cancel")}
        </button>
        <button
          type="submit"
          disabled={!ready}
          className="rounded-full bg-ink px-5 py-2.5 font-medium text-paper disabled:opacity-40"
        >
          {saving ? t("saving") : t("add")}
        </button>
      </div>
    </form>
  );
}

function NeedDate() {
  const t = useTranslations("Tasks");
  return <p className="text-sm text-clay">{t("needDate")}</p>;
}
