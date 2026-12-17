"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Ring } from "@/components/money/Ring";
import { BrandSwitcher } from "@/components/social/BrandSwitcher";
import { PostForm } from "@/components/social/PostForm";
import { useSocial } from "@/components/social/SocialProvider";
import { PlatformBadge, PlatformChips, Segmented, StatusPill, socialCard } from "@/components/social/parts";
import { ErrorNote } from "@/components/tasks/DateNav";
import { Modal } from "@/components/top/Modal";
import { addDays, addMonths, formatDate, monthGrid, sameMonth, startOfWeek, weekDays, type DateKey } from "@/lib/dates";
import {
  PLATFORM_INFO,
  byDateTime,
  isLate,
  newPost,
  weekCounts,
  type Platform,
  type SocialIdea,
  type SocialPost,
} from "@/lib/social";
import { useToday } from "@/lib/useToday";

export function PlanView() {
  const today = useToday();
  if (!today) return <div className="h-96" aria-hidden />;
  return <PlanScreen today={today} />;
}

type Editing = { post: SocialPost; isNew: boolean; idea?: SocialIdea } | null;

function PlanScreen({ today }: { today: DateKey }) {
  const t = useTranslations("Social");
  const api = useSocial();
  const [mode, setMode] = useState<"week" | "month">("week");
  const [day, setDay] = useState(today);
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  const brand = api.brand;

  const platforms = useMemo(() => {
    const set = new Set<Platform>(Object.keys(brand?.weekly_goals ?? {}) as Platform[]);
    for (const p of api.posts) set.add(p.platform);
    if (set.size === 0) set.add("ig");
    return [...set].sort((a, b) => Object.keys(PLATFORM_INFO).indexOf(a) - Object.keys(PLATFORM_INFO).indexOf(b));
  }, [api.posts, brand]);

  const shown = api.posts.filter((p) => !platform || p.platform === platform);
  const byDay = useMemo(() => {
    const m = new Map<DateKey, SocialPost[]>();
    for (const p of [...shown].sort(byDateTime)) if (p.date) m.set(p.date, [...(m.get(p.date) ?? []), p]);
    return m;
  }, [shown]);
  const undated = shown.filter((p) => !p.date && p.status !== "posted");

  const start = mode === "week" ? startOfWeek(day) : day;
  const label =
    mode === "week"
      ? `${formatDate(start, { month: "short", day: "numeric" })} – ${formatDate(addDays(start, 6), sameMonth(start, addDays(start, 6)) ? { day: "numeric" } : { month: "short", day: "numeric" })}`
      : formatDate(day, { month: "long", year: "numeric" });
  const shift = (n: number) => setDay(mode === "week" ? addDays(day, 7 * n) : addMonths(day, n));

  const open = (post: SocialPost) => setEditing({ post, isNew: false });
  const create = (date: DateKey | null) =>
    brand && setEditing({ post: newPost(brand.id, { date, platform: platform ?? platforms[0] ?? "ig" }), isNew: true });

  function drop(date: DateKey, data: string) {
    const [kind, id] = data.split(":");
    if (kind === "post") {
      const p = api.posts.find((x) => x.id === id);
      if (p && p.date !== date) api.updatePost(id, { date, status: p.status === "idea" ? "drafting" : p.status });
    } else if (kind === "idea" && brand) {
      const idea = api.ideas.find((x) => x.id === id);
      if (idea) api.ideaToPost(idea, fromIdea(brand.id, idea, date, platform));
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-1 text-3xl font-bold tracking-tight">{t("planTitle")}</h1>
        <BrandSwitcher />
        <Segmented
          label={t("view")}
          value={mode}
          onChange={setMode}
          options={[
            { value: "week", label: t("week") },
            { value: "month", label: t("month") },
          ]}
        />
        <div className="flex items-center gap-1">
          <button type="button" aria-label={t("previous")} onClick={() => shift(-1)} className="h-9 w-9 rounded-full text-lg hover:bg-sage-tint">
            ‹
          </button>
          <span className="min-w-[7.5rem] text-center text-base font-semibold">{label}</span>
          <button type="button" aria-label={t("next")} onClick={() => shift(1)} className="h-9 w-9 rounded-full text-lg hover:bg-sage-tint">
            ›
          </button>
          <button type="button" onClick={() => setDay(today)} className="ml-1 h-9 rounded-full border border-line px-3 text-sm hover:bg-sage-tint">
            {t("today")}
          </button>
        </div>
        <button type="button" onClick={() => create(today)} className="ml-auto h-10 rounded-full bg-sage px-5 text-sm font-semibold text-white dark:text-paper">
          + {t("newPost")}
        </button>
      </div>

      {api.error && <ErrorNote message={api.error} onClose={api.clearError} />}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <PlatformChips platforms={platforms} value={platform} onChange={setPlatform} />
        <Frequency posts={api.posts} goals={brand?.weekly_goals ?? {}} day={mode === "week" ? start : today} />
      </div>

      {!api.loaded ? (
        <p className="text-sm text-muted">{t("loading")}</p>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px] [&>*]:min-w-0">
          {mode === "week" ? (
            <Week start={start} today={today} byDay={byDay} onOpen={open} onAdd={create} onDrop={drop} />
          ) : (
            <Month day={day} today={today} byDay={byDay} onOpen={open} onAdd={create} onDrop={drop} />
          )}
          <Ideas
            undated={undated}
            platform={platform}
            onOpen={open}
            onPlan={(idea) => brand && setEditing({ post: fromIdea(brand.id, idea, null, platform), isNew: true, idea })}
          />
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} label={t("editPost")}>
        {editing && brand && (
          <PostForm
            post={editing.post}
            brand={brand}
            isNew={editing.isNew}
            onDone={() => setEditing(null)}
            onSaved={editing.idea ? () => api.removeIdea(editing.idea!.id) : undefined}
          />
        )}
      </Modal>
    </div>
  );
}

function fromIdea(brandId: string, idea: SocialIdea, date: DateKey | null, platform: Platform | null) {
  return newPost(brandId, {
    title: idea.text.slice(0, 120),
    pillar: idea.pillar,
    platform: idea.platforms[0] ?? platform ?? "ig",
    date,
    status: "drafting",
  });
}

function Frequency({ posts, goals, day }: { posts: SocialPost[]; goals: Partial<Record<Platform, number>>; day: DateKey }) {
  const t = useTranslations("Social");
  const { planned } = weekCounts(posts, day);
  const entries = Object.entries(goals).filter(([, v]) => v && v > 0) as [Platform, number][];
  if (!entries.length) return null;
  return (
    <div className="ml-auto flex flex-wrap gap-4">
      {entries.map(([p, goal]) => {
        const n = planned.get(p) ?? 0;
        return (
          <div key={p} className="flex items-center gap-2">
            <Ring value={n / goal} size={34} calm />
            <div className="leading-tight">
              <p className="text-sm font-semibold">{PLATFORM_INFO[p].name}</p>
              <p className="text-xs text-muted">{t("thisWeek", { n, goal })}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

type DayProps = {
  today: DateKey;
  byDay: Map<DateKey, SocialPost[]>;
  onOpen: (p: SocialPost) => void;
  onAdd: (d: DateKey) => void;
  onDrop: (d: DateKey, data: string) => void;
};

function useDrop(date: DateKey, onDrop: DayProps["onDrop"]) {
  const [over, setOver] = useState(false);
  return {
    over,
    props: {
      onDragOver: (e: React.DragEvent) => {
        e.preventDefault();
        setOver(true);
      },
      onDragLeave: () => setOver(false),
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        setOver(false);
        const data = e.dataTransfer.getData("text/plain");
        if (data) onDrop(date, data);
      },
    },
  };
}

function Week({ start, ...rest }: DayProps & { start: DateKey }) {
  return (
    <section className={`${socialCard} @container p-3 sm:p-4`}>
      <div className="grid grid-cols-1 gap-2 @xl:grid-cols-2 @4xl:grid-cols-7">
        {weekDays(start).map((d) => (
          <WeekDay key={d} date={d} {...rest} />
        ))}
      </div>
    </section>
  );
}

function WeekDay({ date, today, byDay, onOpen, onAdd, onDrop }: DayProps & { date: DateKey }) {
  const t = useTranslations("Social");
  const { over, props } = useDrop(date, onDrop);
  const posts = byDay.get(date) ?? [];
  const isToday = date === today;
  return (
    <div {...props} className={`flex min-h-24 flex-col gap-2 rounded-2xl p-2 @4xl:min-h-[420px] ${isToday ? "bg-sage-tint/60" : ""} ${over ? "ring-2 ring-sage" : ""}`}>
      <p className={`text-sm ${isToday ? "font-semibold text-sage" : "text-muted"}`}>
        {formatDate(date, { weekday: "short" })} <span className="text-base font-bold text-ink">{formatDate(date, { day: "numeric" })}</span>
      </p>
      {posts.map((p) => (
        <PostCard key={p.id} post={p} today={today} onOpen={() => onOpen(p)} />
      ))}
      <button
        type="button"
        onClick={() => onAdd(date)}
        aria-label={t("addOn", { date: formatDate(date, { month: "short", day: "numeric" }) })}
        className="h-7 rounded-lg border border-dashed border-line text-sm text-muted hover:border-sage hover:text-sage"
      >
        +
      </button>
    </div>
  );
}

function PostCard({ post, today, onOpen }: { post: SocialPost; today: DateKey; onOpen: () => void }) {
  const t = useTranslations("Social");
  const late = isLate(post, today);
  return (
    <button
      type="button"
      draggable
      onDragStart={(e) => e.dataTransfer.setData("text/plain", `post:${post.id}`)}
      onClick={onOpen}
      className={`flex flex-col items-start gap-1 rounded-xl border bg-card p-2 text-left hover:border-sage ${late ? "border-clay/60" : "border-line"} ${post.status === "posted" ? "opacity-80" : ""}`}
    >
      <span className="flex w-full items-center gap-1.5 text-[11px] text-muted">
        <PlatformBadge platform={post.platform} />
        <span className="truncate">
          {t(`format_${post.format}`)}
          {post.time ? ` · ${post.time}` : ""}
        </span>
      </span>
      <span className="line-clamp-2 text-sm font-medium leading-snug">{post.title}</span>
      <span className="flex flex-wrap items-center gap-1">
        <StatusPill status={post.status} />
        {late && <span className="text-[11px] font-semibold text-clay">{t("late")}</span>}
      </span>
    </button>
  );
}

function Month({ day, ...rest }: DayProps & { day: DateKey }) {
  const t = useTranslations("Social");
  const grid = monthGrid(day);
  return (
    <section className={`${socialCard} p-3 sm:p-4`}>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted">
        {grid.slice(0, 7).map((d) => (
          <span key={d} className="py-1">
            {formatDate(d, { weekday: "short" })}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {grid.map((d) => (
          <MonthDay key={d} date={d} inMonth={sameMonth(d, day)} {...rest} more={t("more")} />
        ))}
      </div>
    </section>
  );
}

function MonthDay({ date, inMonth, today, byDay, onOpen, onAdd, onDrop, more }: DayProps & { date: DateKey; inMonth: boolean; more: string }) {
  const { over, props } = useDrop(date, onDrop);
  const posts = byDay.get(date) ?? [];
  return (
    <div
      {...props}
      onClick={(e) => e.target === e.currentTarget && onAdd(date)}
      className={`flex min-h-24 flex-col gap-1 rounded-xl border p-1.5 ${inMonth ? "border-line" : "border-transparent opacity-40"} ${over ? "ring-2 ring-sage" : ""}`}
    >
      <span className={`pointer-events-none self-start rounded-full px-1.5 text-xs ${date === today ? "bg-sage font-semibold text-white dark:text-paper" : "text-muted"}`}>
        {formatDate(date, { day: "numeric" })}
      </span>
      {posts.slice(0, 3).map((p) => (
        <button
          key={p.id}
          type="button"
          draggable
          onDragStart={(e) => e.dataTransfer.setData("text/plain", `post:${p.id}`)}
          onClick={() => onOpen(p)}
          className={`flex items-center gap-1 rounded-md px-1 py-0.5 text-left text-[11px] hover:bg-sage-tint ${p.status === "posted" ? "text-muted line-through" : ""}`}
        >
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${PLATFORM_INFO[p.platform].dot}`} />
          <span className="truncate">{p.title}</span>
        </button>
      ))}
      {posts.length > 3 && <span className="px-1 text-[11px] text-muted">+{posts.length - 3} {more}</span>}
    </div>
  );
}

function Ideas({
  undated,
  platform,
  onOpen,
  onPlan,
}: {
  undated: SocialPost[];
  platform: Platform | null;
  onOpen: (p: SocialPost) => void;
  onPlan: (idea: SocialIdea) => void;
}) {
  const t = useTranslations("Social");
  const api = useSocial();
  const brand = api.brand!;
  const [pillar, setPillar] = useState<string | null>(null);
  const [text, setText] = useState("");
  const list = api.ideas
    .filter((i) => !pillar || i.pillar === pillar)
    .filter((i) => !platform || i.platforms.length === 0 || i.platforms.includes(platform))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned));

  function add(e: React.FormEvent) {
    e.preventDefault();
    const v = text.trim().slice(0, 200);
    if (!v) return;
    api.saveIdea({ id: crypto.randomUUID(), brand_id: brand.id, text: v, pillar, platforms: platform ? [platform] : [], pinned: false });
    setText("");
  }

  return (
    <aside className={`${socialCard} flex flex-col gap-3 p-4`}>
      {undated.length > 0 && (
        <div className="flex flex-col gap-2 border-b border-line pb-3">
          <h2 className="text-base font-semibold">{t("noDate")}</h2>
          {undated.map((p) => (
            <button
              key={p.id}
              type="button"
              draggable
              onDragStart={(e) => e.dataTransfer.setData("text/plain", `post:${p.id}`)}
              onClick={() => onOpen(p)}
              className="flex items-center gap-2 rounded-xl border border-line p-2 text-left text-sm hover:border-sage"
            >
              <PlatformBadge platform={p.platform} />
              <span className="min-w-0 flex-1 truncate">{p.title}</span>
              <StatusPill status={p.status} />
            </button>
          ))}
        </div>
      )}
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-semibold">{t("ideas")}</h2>
        <span className="text-xs text-muted">{t("dragHint")}</span>
      </div>
      {brand.pillars.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          <PillarChip on={pillar === null} onClick={() => setPillar(null)} label={t("allPillars")} />
          {brand.pillars.map((p) => (
            <PillarChip key={p} on={pillar === p} onClick={() => setPillar(pillar === p ? null : p)} label={`${p} · ${api.ideas.filter((i) => i.pillar === p).length}`} />
          ))}
        </div>
      )}
      <form onSubmit={add} className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={200}
          placeholder={t("ideaPlaceholder")}
          aria-label={t("ideaPlaceholder")}
          className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-paper px-3 text-sm outline-none focus:border-sage"
        />
        <button type="submit" disabled={!text.trim()} className="h-10 rounded-xl bg-sage px-3 text-sm font-semibold text-white disabled:opacity-50 dark:text-paper">
          {t("add")}
        </button>
      </form>
      {list.length === 0 && <p className="text-sm text-muted">{t("noIdeas")}</p>}
      <ul className="flex flex-col gap-2">
        {list.map((idea) => (
          <li
            key={idea.id}
            draggable
            onDragStart={(e) => e.dataTransfer.setData("text/plain", `idea:${idea.id}`)}
            className="group flex cursor-grab flex-col gap-1.5 rounded-2xl border border-line p-3 active:cursor-grabbing"
          >
            <div className="flex items-center gap-1.5">
              {idea.pillar && <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] text-ink-soft">{idea.pillar}</span>}
              <button
                type="button"
                aria-pressed={idea.pinned}
                aria-label={t("pin")}
                onClick={() => api.saveIdea({ ...idea, pinned: !idea.pinned })}
                className={`ml-auto text-sm ${idea.pinned ? "text-amber" : "text-line hover:text-amber"}`}
              >
                ★
              </button>
              <button type="button" aria-label={t("deleteIdea")} onClick={() => api.removeIdea(idea.id)} className="text-sm text-muted opacity-60 hover:text-clay group-hover:opacity-100">
                ×
              </button>
            </div>
            <p className="text-sm font-medium leading-snug">{idea.text}</p>
            <div className="flex items-center gap-1">
              {idea.platforms.map((p) => (
                <PlatformBadge key={p} platform={p} />
              ))}
              <button type="button" onClick={() => onPlan(idea)} className="ml-auto rounded-full px-2 py-0.5 text-xs font-medium text-sage hover:bg-sage-tint">
                {t("planIt")} →
              </button>
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}

function PillarChip({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`rounded-full border px-2.5 py-1 text-xs ${on ? "border-ink bg-ink text-paper" : "border-line hover:bg-sage-tint"}`}
    >
      {label}
    </button>
  );
}
