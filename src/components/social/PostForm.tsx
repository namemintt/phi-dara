"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { Check } from "../Check";
import { moneyField } from "../money/EntryForm";
import { useSocial } from "./SocialProvider";
import {
  FORMATS,
  PLATFORMS,
  PLATFORM_INFO,
  STATUSES,
  autoPostProblem,
  canConnect,
  parseCount,
  type Brand,
  type ChecklistItem,
  type Platform,
  type PostFormat,
  type PostStatus,
  type SocialPost,
} from "@/lib/social";

const label = "flex flex-col gap-1.5 text-sm font-medium";
const NUMBERS = ["reach", "likes", "comments", "saves", "shares"] as const;

/** Create or edit a post. Numbers show once it's Posted. */
export function PostForm({
  post,
  brand,
  isNew,
  onDone,
  onSaved,
}: {
  post: SocialPost;
  brand: Brand;
  isNew: boolean;
  onDone: () => void;
  onSaved?: () => void;
}) {
  const t = useTranslations("Social");
  const { savePost, removePost, uploadCover, covers, accounts, publishNow } = useSocial();
  const [draft, setDraft] = useState<SocialPost>(post);
  const [nums, setNums] = useState<Record<string, string>>(() =>
    Object.fromEntries(NUMBERS.map((k) => [k, post[k] === null ? "" : String(post[k])])),
  );
  const [newItem, setNewItem] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(post.publish_state === "failed" ? post.publish_error : null);
  const file = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<SocialPost>) => setDraft((d) => ({ ...d, ...patch }));

  const limit = PLATFORM_INFO[draft.platform].limit;
  const captionLen = (draft.caption ?? "").length + (draft.hashtags ? draft.hashtags.length + 1 : 0);
  const badNumber = NUMBERS.some((k) => Number.isNaN(parseCount(nums[k])));
  const ready = draft.title.trim() && !badNumber;
  const coverUrl = draft.cover_path ? covers.get(draft.cover_path) : draft.image_url ?? undefined;

  // Sending to Instagram/Facebook: only when this brand has that account linked.
  const linked = canConnect(draft.platform) && accounts.some((a) => a.platform === draft.platform);
  const problem = linked ? autoPostProblem(draft) : null;
  const sent = draft.publish_state === "published" || (draft.status === "posted" && !!draft.external_id);
  const canSend = linked && !problem && !sent && draft.status !== "posted";
  const queued = draft.publish_state === "queued";
  const needsTime = queued && (!draft.date || !draft.time);

  /** The post as it should be saved, with the auto-post fields kept in step. */
  function build(): SocialPost {
    const parsed = Object.fromEntries(NUMBERS.map((k) => [k, draft.status === "posted" ? parseCount(nums[k]) : post[k]]));
    const keepQueued = queued && canSend && draft.date && draft.time;
    return {
      ...draft,
      ...parsed,
      title: draft.title.trim().slice(0, 120),
      caption: draft.caption?.trim() || null,
      hashtags: draft.hashtags?.trim() || null,
      asset_url: draft.asset_url?.trim() || null,
      post_url: draft.post_url?.trim() || null,
      posted_at: draft.status === "posted" ? (draft.posted_at ?? new Date().toISOString()) : null,
      publish_state: keepQueued ? "queued" : draft.publish_state === "queued" ? null : draft.publish_state,
      publish_at: keepQueued ? new Date(`${draft.date}T${draft.time}`).toISOString() : draft.publish_state === "queued" ? null : draft.publish_at,
    };
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || needsTime) return;
    savePost(build());
    onSaved?.();
    onDone();
  }

  async function sendNow() {
    if (!ready || !canSend) return;
    setSending(true);
    setSendError(null);
    const ok = await savePost({ ...build(), publish_state: null, publish_at: null });
    const error = ok === false ? null : await publishNow(draft.id);
    setSending(false);
    if (error) return setSendError(error);
    onSaved?.();
    onDone();
  }

  async function onFile(f: File | undefined) {
    if (!f) return;
    setUploading(true);
    const path = await uploadCover(draft, f);
    setUploading(false);
    if (path) set({ cover_path: path });
  }

  const select = `${moneyField} font-normal`;
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <h2 className="text-xl font-bold tracking-tight">{isNew ? t("newPost") : t("editPost")}</h2>
      <label className={label}>
        {t("postTitle")}
        <input autoFocus value={draft.title} onChange={(e) => set({ title: e.target.value })} maxLength={120} placeholder={t("postTitlePlaceholder")} className={select} />
      </label>

      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t("platform")}>
        {PLATFORMS.map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={draft.platform === p}
            onClick={() => set({ platform: p as Platform })}
            className={`flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm ${draft.platform === p ? "border-ink bg-ink text-paper" : "border-line hover:bg-sage-tint"}`}
          >
            <span className={`h-2 w-2 rounded-full ${PLATFORM_INFO[p].dot}`} />
            {PLATFORM_INFO[p].name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <label className={label}>
          {t("format")}
          <select value={draft.format} onChange={(e) => set({ format: e.target.value as PostFormat })} className={select}>
            {FORMATS.map((f) => (
              <option key={f} value={f}>
                {t(`format_${f}`)}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          {t("status")}
          <select value={draft.status} onChange={(e) => set({ status: e.target.value as PostStatus })} className={select}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`status_${s}`)}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          {t("date")}
          <input type="date" value={draft.date ?? ""} onChange={(e) => set({ date: e.target.value || null })} className={select} />
        </label>
        <label className={label}>
          {t("time")}
          <input type="time" value={draft.time ?? ""} onChange={(e) => set({ time: e.target.value || null })} className={select} />
        </label>
      </div>

      {brand.pillars.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-sm font-medium">{t("pillar")}</span>
          {brand.pillars.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={draft.pillar === p}
              onClick={() => set({ pillar: draft.pillar === p ? null : p })}
              className={`rounded-full border px-2.5 py-1 text-xs ${draft.pillar === p ? "border-sage bg-sage-tint font-semibold text-sage" : "border-line hover:bg-sage-tint"}`}
            >
              {p}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-3">
        <button
          type="button"
          onClick={() => file.current?.click()}
          className="relative flex aspect-[4/5] items-center justify-center overflow-hidden rounded-xl border-[1.5px] border-dashed border-line bg-paper text-center text-xs text-muted hover:border-sage"
        >
          {coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={coverUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <span className="px-2">{uploading ? t("uploading") : `+ ${t("addCover")}`}</span>
          )}
        </button>
        <input ref={file} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        <label className={label}>
          <span className="flex justify-between">
            {t("caption")}
            {limit && (
              <span className={`text-xs font-normal ${captionLen > limit ? "text-clay" : "text-muted"}`}>
                {captionLen.toLocaleString()} / {limit.toLocaleString()}
              </span>
            )}
          </span>
          <textarea value={draft.caption ?? ""} onChange={(e) => set({ caption: e.target.value.slice(0, 5000) })} rows={4} className={`${select} resize-y`} />
        </label>
      </div>
      <label className={label}>
        {t("hashtags")}
        <input value={draft.hashtags ?? ""} onChange={(e) => set({ hashtags: e.target.value.slice(0, 1000) })} placeholder="#brand #tips" className={select} />
      </label>
      <label className={label}>
        {t("assetLink")}
        <input value={draft.asset_url ?? ""} onChange={(e) => set({ asset_url: e.target.value.slice(0, 500) })} placeholder="drive.google.com/…" className={select} />
      </label>

      <Checklist items={draft.checklist} onChange={(checklist) => set({ checklist })} newItem={newItem} setNewItem={setNewItem} />

      {linked && !sent && draft.status !== "posted" && (
        <div className="flex flex-col gap-2 rounded-2xl border border-line p-3">
          {problem ? (
            <p className="text-sm text-muted">{t(`autoProblem_${problem}`, { platform: PLATFORM_INFO[draft.platform].name })}</p>
          ) : (
            <>
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={queued}
                  onChange={(e) => set({ publish_state: e.target.checked ? "queued" : null })}
                  className="h-4 w-4 accent-[var(--sage)]"
                />
                {t("autoPost", { platform: PLATFORM_INFO[draft.platform].name })}
              </label>
              <p className={`text-xs ${needsTime ? "text-clay" : "text-muted"}`}>
                {needsTime ? t("autoPostNeedsTime") : queued ? t("autoPostWhen", { date: draft.date!, time: draft.time! }) : t("autoPostHint")}
              </p>
            </>
          )}
          {sendError && (
            <p role="alert" className="text-sm text-clay">
              {t("sendFailed", { error: sendError })}
            </p>
          )}
        </div>
      )}
      {sent && draft.post_url && (
        <p className="text-sm text-muted">
          {t("sentFromApp")}{" "}
          <a href={draft.post_url} target="_blank" rel="noreferrer" className="font-medium text-sage underline">
            {t("openPost")}
          </a>
        </p>
      )}

      {draft.status === "posted" && (
        <div className="flex flex-col gap-3 rounded-2xl bg-sage-tint/40 p-3">
          <label className={label}>
            {t("postLink")}
            <input value={draft.post_url ?? ""} onChange={(e) => set({ post_url: e.target.value.slice(0, 500) })} placeholder="instagram.com/p/…" className={select} />
          </label>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {NUMBERS.map((k) => (
              <label key={k} className="flex flex-col gap-1 text-xs font-medium">
                {t(`n_${k}`)}
                <input
                  inputMode="decimal"
                  value={nums[k]}
                  onChange={(e) => setNums((n) => ({ ...n, [k]: e.target.value.slice(0, 12) }))}
                  placeholder="–"
                  aria-invalid={Number.isNaN(parseCount(nums[k]))}
                  className={`${moneyField} py-1.5 aria-[invalid=true]:border-clay`}
                />
              </label>
            ))}
          </div>
          <p className="text-xs text-muted">{t("numbersHint")}</p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {!isNew && (
          <button
            type="button"
            onClick={() => {
              if (!confirm) return setConfirm(true);
              removePost(post);
              onDone();
            }}
            className="h-10 rounded-full px-3 text-sm font-medium text-clay hover:bg-clay/10"
          >
            {confirm ? t("deleteConfirm") : t("delete")}
          </button>
        )}
        <button type="button" onClick={onDone} className="ml-auto h-10 rounded-full px-4 text-sm font-medium text-muted hover:text-ink">
          {t("cancel")}
        </button>
        {canSend && (
          <button
            type="button"
            onClick={sendNow}
            disabled={!ready || uploading || sending}
            className="h-10 rounded-full border border-sage px-4 text-sm font-semibold text-sage hover:bg-sage-tint disabled:opacity-50"
          >
            {sending ? t("sending") : t("postNow")}
          </button>
        )}
        <button type="submit" disabled={!ready || uploading || sending || needsTime} className="h-10 rounded-full bg-sage px-5 text-sm font-semibold text-white disabled:opacity-50 dark:text-paper">
          {isNew ? t("addPost") : t("save")}
        </button>
      </div>
    </form>
  );
}

export function Checklist({
  items,
  onChange,
  newItem,
  setNewItem,
}: {
  items: ChecklistItem[];
  onChange: (items: ChecklistItem[]) => void;
  newItem: string;
  setNewItem: (v: string) => void;
}) {
  const t = useTranslations("Social");
  const add = () => {
    const text = newItem.trim().slice(0, 60);
    if (!text || items.length >= 12) return;
    onChange([...items, { text, done: false }]);
    setNewItem("");
  };
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-sm font-medium">{t("checklist")}</p>
      <div className="flex flex-wrap gap-1.5">
        {items.map((it, i) => (
          <span key={i} className="flex items-center gap-1.5 rounded-full border border-line py-1 pl-1.5 pr-1 text-sm">
            <Check checked={it.done} label={it.text} onChange={() => onChange(items.map((x, j) => (j === i ? { ...x, done: !x.done } : x)))} />
            <span className={it.done ? "text-muted line-through" : ""}>{it.text}</span>
            <button type="button" aria-label={t("removeItem", { item: it.text })} onClick={() => onChange(items.filter((_, j) => j !== i))} className="px-1 text-muted hover:text-clay">
              ×
            </button>
          </span>
        ))}
        <input
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          onBlur={add}
          placeholder={`+ ${t("addStep")}`}
          aria-label={t("addStep")}
          className="h-8 w-28 rounded-full border border-dashed border-line bg-transparent px-3 text-sm outline-none focus:border-sage"
        />
      </div>
    </div>
  );
}
