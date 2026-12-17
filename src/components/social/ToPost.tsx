"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Check } from "../Check";
import { PlatformBadge, StatusPill } from "./parts";
import { useSocialPosts } from "./useSocialPosts";
import { addDays, formatDate, type DateKey } from "@/lib/dates";
import { isLate } from "@/lib/social";

/** Posts due on `date` (and, for today, the ones that slipped this past week). */
export function ToPost({ date, today }: { date: DateKey; today: DateKey }) {
  const t = useTranslations("Social");
  const from = date === today ? addDays(today, -7) : date;
  const social = useSocialPosts(from, date);
  if (!social.on || !social.loaded) return null;
  const list = social.posts.filter((p) => p.date === date || (date === today && isLate(p, today)));
  if (list.length === 0) return null;
  const left = list.filter((p) => p.status !== "posted").length;

  return (
    <section className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-card p-5">
      <div className="flex items-center gap-2">
        <span className="h-2 w-2 rounded-full bg-lilac" />
        <h2 className="font-semibold">{date === today ? t("toPostToday") : t("toPostOn", { date: formatDate(date, { month: "short", day: "numeric" }) })}</h2>
        <span className="text-sm text-muted">{t("leftCount", { count: left })}</span>
        <Link href="/social/plan" className="ml-auto rounded-full border border-line px-3 py-1 text-sm font-medium hover:bg-sage-tint">
          {t("open")}
        </Link>
      </div>
      <ul className="flex flex-col gap-1">
        {list.map((p) => {
          const posted = p.status === "posted";
          const brand = social.brandOf(p);
          return (
            <li key={p.id} className="flex items-center gap-3 rounded-xl px-1 py-1.5">
              <Check checked={posted} label={t("markPosted")} onChange={() => !posted && social.markPosted(p)} />
              <PlatformBadge platform={p.platform} />
              <span className={`min-w-0 flex-1 ${posted ? "text-muted line-through" : ""}`}>
                <span className="block truncate text-[15px]">{p.title}</span>
                <span className="block text-xs text-muted">
                  {t(`format_${p.format}`)}
                  {p.time ? ` · ${p.time}` : ""}
                  {social.manyBrands && brand ? ` · ${brand.name}` : ""}
                  {isLate(p, today) ? ` · ${t("lateFrom", { date: formatDate(p.date!, { month: "short", day: "numeric" }) })}` : ""}
                </span>
              </span>
              {!posted && <StatusPill status={p.status} />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
