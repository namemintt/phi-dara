"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { moneyField } from "../money/EntryForm";
import { useSocialPosts } from "./useSocialPosts";
import { createClient } from "@/lib/supabase/client";
import { formatDate, toKey } from "@/lib/dates";
import { OTHER_VIEWS, notifySocialChanged } from "@/lib/events";
import { PLATFORMS, PLATFORM_INFO, newPost, type Platform } from "@/lib/social";

/** Quick add's Post tab: a title, a platform, a day and (with several) a brand. */
export function QuickPost({ onClose, onDone }: { onClose: () => void; onDone: (msg: string) => void }) {
  const t = useTranslations("Social");
  const today = toKey(new Date());
  const { brands } = useSocialPosts(today, today);
  const active = brands.filter((b) => !b.archived_at);
  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState<Platform>("ig");
  const [date, setDate] = useState(today);
  const [brandId, setBrandId] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chosen = active.find((b) => b.id === brandId) ?? active.find((b) => b.id === localStorage.getItem("social-brand")) ?? active[0];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    const supabase = createClient();
    let id = chosen?.id;
    if (!id) {
      // First post before ever opening Social: make "My account".
      id = crypto.randomUUID();
      const { error } = await supabase.from("social_brands").insert({ id, name: "My account", pillars: [], weekly_goals: {}, following: {} });
      if (error) {
        setSaving(false);
        return setError(error.message);
      }
    }
    const post = newPost(id, { title: title.trim().slice(0, 120), platform, date: date || null, status: "drafting" });
    const { error } = await supabase.from("social_posts").insert(post);
    setSaving(false);
    if (error) return setError(error.message);
    notifySocialChanged();
    window.dispatchEvent(new Event(OTHER_VIEWS));
    onDone(t("quickAdded", { date: date ? formatDate(date, { month: "short", day: "numeric" }) : "–" }));
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-bold tracking-tight">{t("newPost")}</h2>
        <p className="text-sm text-muted">{t("quickHint")}</p>
      </div>
      <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder={t("postTitlePlaceholder")} aria-label={t("postTitle")} className={moneyField} />
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t("platform")}>
        {PLATFORMS.filter((p) => p !== "other").map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={platform === p}
            onClick={() => setPlatform(p)}
            className={`flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm ${platform === p ? "border-ink bg-ink text-paper" : "border-line hover:bg-sage-tint"}`}
          >
            <span className={`h-2 w-2 rounded-full ${PLATFORM_INFO[p].dot}`} />
            {PLATFORM_INFO[p].name}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("date")}
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${moneyField} font-normal`} />
        </label>
        {active.length > 1 && (
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {t("brand")}
            <select value={chosen?.id ?? ""} onChange={(e) => setBrandId(e.target.value)} className={`${moneyField} font-normal`}>
              {active.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {error && <p className="text-sm text-clay">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="h-10 rounded-full px-4 text-sm font-medium text-muted hover:text-ink">
          {t("cancel")}
        </button>
        <button type="submit" disabled={!title.trim() || saving} className="h-10 rounded-full bg-sage px-5 text-sm font-semibold text-white disabled:opacity-50 dark:text-paper">
          {saving ? t("saving") : t("addPost")}
        </button>
      </div>
    </form>
  );
}
