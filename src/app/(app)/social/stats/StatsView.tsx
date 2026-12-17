"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { moneyField } from "@/components/money/EntryForm";
import { BrandSwitcher } from "@/components/social/BrandSwitcher";
import { PostForm } from "@/components/social/PostForm";
import { useSocial } from "@/components/social/SocialProvider";
import { PlatformBadge, Segmented, socialCard } from "@/components/social/parts";
import { ErrorNote } from "@/components/tasks/DateNav";
import { Modal } from "@/components/top/Modal";
import { addDays, addMonths, formatDate, fromKey, toKey, type DateKey } from "@/lib/dates";
import {
  PLATFORMS,
  PLATFORM_INFO,
  bestPost,
  byDateTime,
  compact,
  engagementRate,
  followerSeries,
  followerSummary,
  parseCount,
  socialNote,
  type Platform,
  type SocialPost,
} from "@/lib/social";
import { useToday } from "@/lib/useToday";

export function StatsView() {
  const today = useToday();
  if (!today) return <div className="h-96" aria-hidden />;
  return <StatsScreen today={today} />;
}

const monthEnd = (first: DateKey) => addDays(addMonths(first, 1), -1);

function StatsScreen({ today }: { today: DateKey }) {
  const t = useTranslations("Social");
  const api = useSocial();
  const brand = api.brand;
  const [platform, setPlatform] = useState<Platform | "all">("all");
  const [month, setMonth] = useState(addMonths(today, 0));
  const [logging, setLogging] = useState(false);
  const [editing, setEditing] = useState<SocialPost | null>(null);

  const available = useMemo(() => {
    const set = new Set<Platform>(Object.keys(brand?.weekly_goals ?? {}) as Platform[]);
    for (const p of api.posts) set.add(p.platform);
    for (const f of api.followers) set.add(f.platform);
    const list = PLATFORMS.filter((p) => set.has(p));
    return list.length ? list : (["ig"] as Platform[]);
  }, [api.posts, api.followers, brand]);

  const from = month;
  const to = monthEnd(month);
  const prevFrom = addMonths(month, -1);
  const onPlatform = (p: SocialPost) => platform === "all" || p.platform === platform;
  const inMonth = api.posts.filter((p) => onPlatform(p) && p.date && p.date >= from && p.date <= to);
  const posted = inMonth.filter((p) => p.status === "posted").sort(byDateTime).reverse();
  const planned = inMonth.filter((p) => p.status !== "idea");
  const prevPosted = api.posts.filter((p) => onPlatform(p) && p.status === "posted" && p.date && p.date >= prevFrom && p.date < from);

  const summary = followerSummary(api.followers, from, to < today ? to : today);
  const counted = [...summary.entries()].filter(([p]) => platform === "all" || p === platform);
  const followersNow = counted.length ? counted.reduce((s, [, v]) => s + v.now, 0) : null;
  const followersChange = counted.some(([, v]) => v.change !== null) ? counted.reduce((s, [, v]) => s + (v.change ?? 0), 0) : null;

  const rate = engagementRate(posted);
  const prevRate = engagementRate(prevPosted);
  const best = bestPost(posted);
  const note = socialNote(posted);

  const chartPlatform: Platform =
    platform !== "all" ? platform : ([...summary.entries()].sort((a, b) => b[1].now - a[1].now)[0]?.[0] ?? available[0]);
  const series = followerSeries(api.followers, chartPlatform, to < today ? to : today);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-1 text-3xl font-bold tracking-tight">{t("statsTitle")}</h1>
        <BrandSwitcher />
        <Segmented
          label={t("platform")}
          value={platform}
          onChange={setPlatform}
          options={[{ value: "all" as const, label: t("all") }, ...available.map((p) => ({ value: p, label: PLATFORM_INFO[p].name }))]}
        />
        <div className="flex items-center gap-1">
          <button type="button" aria-label={t("previous")} onClick={() => setMonth(addMonths(month, -1))} className="h-9 w-9 rounded-full text-lg hover:bg-sage-tint">
            ‹
          </button>
          <span className="min-w-[8.5rem] text-center text-base font-semibold">{formatDate(month, { month: "long", year: "numeric" })}</span>
          <button type="button" aria-label={t("next")} onClick={() => setMonth(addMonths(month, 1))} className="h-9 w-9 rounded-full text-lg hover:bg-sage-tint">
            ›
          </button>
        </div>
        <button type="button" onClick={() => setLogging(true)} className="ml-auto h-10 rounded-full bg-sage px-5 text-sm font-semibold text-white dark:text-paper">
          + {t("logFollowers")}
        </button>
      </div>

      {api.error && <ErrorNote message={api.error} onClose={api.clearError} />}

      {!api.loaded ? (
        <p className="text-sm text-muted">{t("loading")}</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <Kpi
              label={platform === "all" ? t("followersAll") : t("followersOn", { platform: PLATFORM_INFO[platform].name })}
              value={compact(followersNow)}
              sub={followersChange !== null ? t("followersChange", { n: `${followersChange >= 0 ? "+" : ""}${followersChange.toLocaleString()}` }) : t("noFollowers")}
              tone={followersChange !== null && followersChange < 0 ? "text-clay" : "text-sage"}
            />
            <Kpi
              label={t("engagement")}
              value={rate === null ? "–" : `${(rate * 100).toFixed(1)}%`}
              sub={
                rate !== null && prevRate !== null
                  ? t("vsLast", { n: `${rate >= prevRate ? "+" : ""}${((rate - prevRate) * 100).toFixed(1)}` })
                  : t("engagementHint")
              }
            />
            <Kpi label={t("postsThisMonth")} value={`${posted.length} / ${planned.length}`} sub={t("postedOfPlanned")} />
            <Kpi
              label={t("bestPost")}
              value={best ? t("reachValue", { n: compact(best.reach) }) : "–"}
              sub={best ? `${PLATFORM_INFO[best.platform].name} · ${best.title}` : t("noNumbers")}
            />
          </div>

          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] [&>*]:min-w-0">
            <section className={`${socialCard} flex flex-col gap-3`}>
              <div className="flex items-baseline justify-between">
                <h2 className="text-base font-semibold">{t("followersChart", { platform: PLATFORM_INFO[chartPlatform].name })}</h2>
                <span className="text-xs text-muted">{t("weekly")}</span>
              </div>
              <LineChart points={series} />
              {note && (
                <p className="rounded-xl bg-paper px-3 py-2 text-sm text-ink-soft">
                  ✦ {t("noteFormatSaves", { format: t(`format_${note.format}`), times: note.times })}
                </p>
              )}
            </section>

            <section className={`${socialCard} flex flex-col gap-3`}>
              <div className="flex items-baseline justify-between">
                <h2 className="text-base font-semibold">{t("postsTable")}</h2>
                <span className="text-xs text-muted">{t("postsTableHint")}</span>
              </div>
              {posted.length === 0 ? (
                <p className="text-sm text-muted">{t("noPosted")}</p>
              ) : (
                <div className="-mx-2 overflow-x-auto">
                  <table className="w-full min-w-[560px] text-sm">
                    <thead>
                      <tr className="border-b border-line text-left text-xs text-muted">
                        <th className="px-2 py-2 font-medium">{t("date")}</th>
                        <th className="px-2 py-2 font-medium">{t("post")}</th>
                        {(["reach", "likes", "comments", "saves"] as const).map((k) => (
                          <th key={k} className="px-2 py-2 text-right font-medium">
                            {t(`n_${k}`)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {posted.map((p) => (
                        <tr key={p.id} onClick={() => setEditing(p)} className="cursor-pointer border-b border-line/60 last:border-0 hover:bg-sage-tint/40">
                          <td className="whitespace-nowrap px-2 py-2.5 text-muted">{formatDate(p.date!, { month: "short", day: "numeric" })}</td>
                          <td className="px-2 py-2.5">
                            <span className="flex items-center gap-2">
                              <PlatformBadge platform={p.platform} />
                              <span className="min-w-0">
                                <span className="block truncate font-medium">{p.title}</span>
                                <span className="block text-xs text-muted">{t(`format_${p.format}`)}</span>
                              </span>
                            </span>
                          </td>
                          {p.reach === null && p.likes === null && p.comments === null && p.saves === null ? (
                            <td colSpan={4} className="px-2 py-2.5 text-right text-sm font-medium text-sage">
                              + {t("addNumbers")}
                            </td>
                          ) : (
                            (["reach", "likes", "comments", "saves"] as const).map((k) => (
                              <td key={k} className="px-2 py-2.5 text-right tabular-nums">
                                {compact(p[k])}
                              </td>
                            ))
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="mt-auto text-xs text-muted">{t("manualNote")}</p>
            </section>
          </div>
        </>
      )}

      <Modal open={logging} onClose={() => setLogging(false)} label={t("logFollowers")}>
        {logging && <LogFollowers platforms={available} today={today} onDone={() => setLogging(false)} />}
      </Modal>
      <Modal open={editing !== null} onClose={() => setEditing(null)} label={t("editPost")}>
        {editing && brand && <PostForm post={editing} brand={brand} isNew={false} onDone={() => setEditing(null)} />}
      </Modal>
    </div>
  );
}

function Kpi({ label, value, sub, tone = "text-ink-soft" }: { label: string; value: string; sub: string; tone?: string }) {
  return (
    <section className={`${socialCard} flex min-w-0 flex-col gap-1`}>
      <p className="text-sm text-muted">{label}</p>
      <p className="text-3xl font-bold tracking-tight">{value}</p>
      <p className={`truncate text-xs font-semibold ${tone}`}>{sub}</p>
    </section>
  );
}

function LineChart({ points }: { points: { week: DateKey; value: number | null }[] }) {
  const t = useTranslations("Social");
  const known = points.filter((p): p is { week: DateKey; value: number } => p.value !== null);
  if (known.length < 2) return <p className="py-10 text-center text-sm text-muted">{t("chartEmpty")}</p>;
  const W = 480;
  const H = 170;
  const pad = { l: 26, r: 26, t: 22, b: 26 };
  const min = Math.min(...known.map((p) => p.value));
  const max = Math.max(...known.map((p) => p.value));
  const span = max - min || 1;
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / (points.length - 1);
  const y = (v: number) => pad.t + (1 - (v - min) / span) * (H - pad.t - pad.b);
  const coords = points.map((p, i) => (p.value === null ? null : ([x(i), y(p.value), p.value] as const)));
  const path = coords
    .filter((c): c is readonly [number, number, number] => c !== null)
    .map((c, i) => `${i ? "L" : "M"}${c[0].toFixed(1)},${c[1].toFixed(1)}`)
    .join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={t("followersChartLabel")}>
      <path d={path} fill="none" stroke="var(--selfcare)" strokeWidth={2.5} strokeLinejoin="round" />
      {coords.map(
        (c, i) =>
          c && (
            <g key={i}>
              <circle cx={c[0]} cy={c[1]} r={4} fill="var(--selfcare)" />
              <text x={c[0]} y={c[1] - 9} textAnchor="middle" fontSize={11} fill="var(--muted)">
                {compact(c[2])}
              </text>
            </g>
          ),
      )}
      {points.map((p, i) => (
        <text key={p.week} x={x(i)} y={H - 6} textAnchor="middle" fontSize={11} fill="var(--muted)">
          {formatDate(p.week, { month: "short", day: "numeric" })}
        </text>
      ))}
    </svg>
  );
}

function LogFollowers({ platforms, today, onDone }: { platforms: Platform[]; today: DateKey; onDone: () => void }) {
  const t = useTranslations("Social");
  const { brand, followers, logFollowers } = useSocial();
  const [date, setDate] = useState(today);
  const latest = followerSummary(followers, today, today);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(platforms.map((p) => [p, latest.get(p) ? String(latest.get(p)!.now) : ""])),
  );
  const parsed = platforms.map((p) => [p, parseCount(values[p] ?? "")] as const);
  const bad = parsed.some(([, v]) => Number.isNaN(v));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (bad || !brand) return;
    logFollowers(parsed.filter(([, v]) => v !== null).map(([platform, v]) => ({ brand_id: brand.id, platform, date, followers: v! })));
    onDone();
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-bold tracking-tight">{t("logFollowers")}</h2>
        <p className="text-sm text-muted">{t("logFollowersHint")}</p>
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {t("date")}
        <input type="date" value={date} max={toKey(fromKey(today))} onChange={(e) => setDate(e.target.value || today)} className={`${moneyField} font-normal sm:w-48`} />
      </label>
      <div className="grid grid-cols-[minmax(0,1fr)_140px] items-center gap-2 text-sm">
        {platforms.map((p) => (
          <FollowerRow key={p} platform={p} value={values[p] ?? ""} onChange={(v) => setValues((s) => ({ ...s, [p]: v }))} />
        ))}
      </div>
      <p className="text-xs text-muted">{t("postNumbersHint")}</p>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onDone} className="h-10 rounded-full px-4 text-sm font-medium text-muted hover:text-ink">
          {t("cancel")}
        </button>
        <button type="submit" disabled={bad} className="h-10 rounded-full bg-sage px-5 text-sm font-semibold text-white disabled:opacity-50 dark:text-paper">
          {t("save")}
        </button>
      </div>
    </form>
  );
}

function FollowerRow({ platform, value, onChange }: { platform: Platform; value: string; onChange: (v: string) => void }) {
  const name = PLATFORM_INFO[platform].name;
  return (
    <>
      <span className="flex items-center gap-2">
        <PlatformBadge platform={platform} /> {name}
      </span>
      <input
        aria-label={`${name} followers`}
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, 12))}
        placeholder="12.4k"
        aria-invalid={Number.isNaN(parseCount(value))}
        className={`${moneyField} py-1.5 aria-[invalid=true]:border-clay`}
      />
    </>
  );
}
