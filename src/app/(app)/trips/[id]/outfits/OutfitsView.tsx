"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Modal } from "@/components/top/Modal";
import { LookForm, type LookPhotos } from "@/components/trips/LookForm";
import { useSignedUrls } from "@/components/trips/media";
import { useTrip } from "@/components/trips/TripProvider";
import { Photo, card, field, ghostBtn, primaryBtn } from "@/components/trips/parts";
import { useLooks } from "@/components/trips/useLooks";
import { formatDate, type DateKey } from "@/lib/dates";
import { PACK_CATEGORIES, closet, guessCategory, looksByDay, looksByPlace, packingList, type PackCategory, type TripLook } from "@/lib/tripLooks";
import { tripDates } from "@/lib/trips";

type View = "day" | "place" | "closet";

export function OutfitsView() {
  const t = useTranslations("Trips.looks");
  const tt = useTranslations("Trips");
  const api = useTrip();
  const L = useLooks();
  const dates = tripDates(api.trip!);
  const [view, setView] = useState<View>("day");
  const [person, setPerson] = useState<string | null>(null);
  const [editing, setEditing] = useState<TripLook | null>(null);
  const me = api.me;
  const who = person ?? me;
  const mine = who === me;

  const paths = L.looks.flatMap((l) => [l.photo_path, l.inspo_path]).filter((p): p is string => Boolean(p));
  const urls = useSignedUrls(api.supabase, paths);
  const url = (p: string | null) => (p ? (urls.urls.get(p) ?? api.photos.get(p)) : undefined);

  // People whose shared looks I can see.
  const people = useMemo(() => {
    const ids = new Set(L.looks.filter((l) => l.user_id !== me).map((l) => l.user_id));
    return api.members.filter((m) => m.user_id && ids.has(m.user_id));
  }, [L.looks, api.members, me]);
  const shown = L.looks.filter((l) => l.user_id === who);
  const places = useMemo(
    () => [...new Set([...api.stops.rows.map((s) => s.title), ...api.trip!.places])].slice(0, 60),
    [api.stops.rows, api.trip],
  );
  const dayIndex = (d: DateKey) => dates.indexOf(d) + 1;

  const blank = (): TripLook => ({
    id: crypto.randomUUID(),
    trip_id: api.id,
    user_id: me ?? "",
    date: view === "day" && dates.length ? (dates[0] ?? null) : null,
    place: null,
    title: "",
    photo_path: null,
    inspo_path: null,
    inspo_url: null,
    items: [],
    tip: null,
    shared: false,
    sort_order: 0,
  });

  const save = async (l: TripLook, ph: LookPhotos) => {
    const before = L.looks.find((x) => x.id === l.id);
    let photo_path = ph.clearPhoto ? null : l.photo_path;
    let inspo_path = ph.clearInspo ? null : l.inspo_path;
    if (ph.photo) {
      const p = await api.uploadPhoto(ph.photo, "looks");
      if (!p) return false;
      photo_path = p;
    }
    if (ph.inspo) {
      const p = await api.uploadPhoto(ph.inspo, "looks");
      if (!p) return false;
      inspo_path = p;
    }
    const ok = await L.saveLook({ ...l, photo_path, inspo_path, sort_order: before ? l.sort_order : Date.now() });
    if (ok) {
      if (before?.photo_path && before.photo_path !== photo_path) api.removePhoto(before.photo_path);
      if (before?.inspo_path && before.inspo_path !== inspo_path) api.removePhoto(before.inspo_path);
      setEditing(null);
    }
    return ok;
  };

  const card3 = (l: TripLook) => (
    <LookCard
      key={l.id}
      look={l}
      day={l.date && dates.includes(l.date) ? dayIndex(l.date) : null}
      photoUrl={url(l.photo_path)}
      inspoUrl={url(l.inspo_path)}
      onOpen={mine ? () => setEditing(l) : undefined}
    />
  );

  const seg = (on: boolean) => `h-9 rounded-full px-4 text-sm font-medium ${on ? "bg-ink text-paper" : "text-ink-soft hover:text-ink"}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-full border border-line bg-card p-1">
          {(["day", "place", "closet"] as View[]).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={seg(view === v)}>
              {t(`view.${v}`)}
            </button>
          ))}
        </div>
        {people.length > 0 && (
          <label className="flex items-center gap-2 text-sm text-muted">
            {t("showing")}
            <select value={who ?? ""} onChange={(e) => setPerson(e.target.value === me ? null : e.target.value)} className={`${field} h-9 rounded-full py-1`}>
              <option value={me ?? ""}>{t("you")}</option>
              {people.map((m) => (
                <option key={m.id} value={m.user_id!}>
                  {m.display_name ?? m.email.split("@")[0]}
                </option>
              ))}
            </select>
          </label>
        )}
        {mine && (
          <button type="button" onClick={() => setEditing(blank())} className={`${primaryBtn} ml-auto`}>
            + {t("addLook")}
          </button>
        )}
      </div>

      <div className={`grid grid-cols-1 items-start gap-4 ${mine ? "xl:grid-cols-[1fr_20rem]" : ""} [&>*]:min-w-0`}>
        <div>
          {!L.loaded ? (
            <p className="text-sm text-muted">{tt("loading")}</p>
          ) : shown.length === 0 ? (
            <section className={`${card} p-8`}>
              <h2 className="text-lg font-semibold">{mine ? t("emptyTitle") : t("emptyOther")}</h2>
              {mine && <p className="mt-1 max-w-lg text-sm text-muted">{t("emptyBody")}</p>}
            </section>
          ) : view === "closet" ? (
            <Closet looks={shown} />
          ) : (
            <div className="flex flex-col gap-5">
              {(view === "day"
                ? looksByDay(shown, dates).map((g) => ({
                    key: g.date ?? "none",
                    label: g.date ? `${tt("dayN", { n: dayIndex(g.date) })} · ${formatDate(g.date, { weekday: "short", month: "short", day: "numeric" })}` : t("anyDay"),
                    looks: g.looks,
                  }))
                : looksByPlace(shown).map((g) => ({ key: g.place ?? "none", label: g.place ?? t("noPlace"), looks: g.looks }))
              ).map((g) => (
                <section key={g.key}>
                  <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{g.label}</h2>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">{g.looks.map(card3)}</div>
                </section>
              ))}
            </div>
          )}
        </div>
        {mine && L.loaded && <Packing looks={shown} L={L} />}
      </div>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} label={t("look")}>
        {editing && (
          <>
            <h2 className="mb-4 text-lg font-semibold">{L.looks.some((x) => x.id === editing.id) ? t("editLook") : t("addLook")}</h2>
            <LookForm
              key={editing.id}
              initial={editing}
              dates={dates}
              places={places}
              photoUrl={url(editing.photo_path)}
              inspoUrl={url(editing.inspo_path)}
              onSave={save}
              onDelete={
                L.looks.some((x) => x.id === editing.id)
                  ? () => {
                      L.removeLook(editing);
                      api.removePhoto(editing.photo_path);
                      api.removePhoto(editing.inspo_path);
                      setEditing(null);
                    }
                  : undefined
              }
            />
          </>
        )}
      </Modal>
    </div>
  );
}

function LookCard({ look, day, photoUrl, inspoUrl, onOpen }: { look: TripLook; day: number | null; photoUrl?: string; inspoUrl?: string; onOpen?: () => void }) {
  const t = useTranslations("Trips.looks");
  const tt = useTranslations("Trips");
  const head = [day ? tt("dayN", { n: day }) : null, look.place].filter(Boolean).join(" · ");
  const body = (
    <>
      <div className="flex items-center gap-2">
        <span className="truncate text-[11px] font-semibold uppercase tracking-wide text-muted">{head || t("anyDay")}</span>
        {look.shared && <span className="ml-auto rounded-full bg-sage-tint px-2 py-0.5 text-[10px] font-semibold text-ink-soft">{t("shared")}</span>}
      </div>
      <h3 className="mt-1 font-semibold">{look.title}</h3>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Photo url={photoUrl} label={t("outfitPhoto")} className="aspect-[3/4] w-full rounded-xl" />
        {inspoUrl ? (
          <Photo url={inspoUrl} label={t("inspo")} className="aspect-[3/4] w-full rounded-xl" />
        ) : look.inspo_url ? (
          <a
            href={look.inspo_url}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="flex aspect-[3/4] w-full items-center justify-center rounded-xl bg-paper p-3 text-center text-xs font-medium text-sage underline"
          >
            {t("openInspo")}
          </a>
        ) : (
          <Photo label={t("inspo")} className="aspect-[3/4] w-full rounded-xl" />
        )}
      </div>
      {look.items.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {look.items.map((i) => (
            <span key={i} className="rounded-full border border-line bg-paper px-2.5 py-0.5 text-xs">
              {i}
            </span>
          ))}
        </div>
      )}
      {look.tip && <p className="mt-3 rounded-lg bg-paper px-3 py-2 text-xs text-ink-soft">{look.tip}</p>}
    </>
  );
  return onOpen ? (
    <button type="button" onClick={onOpen} className={`${card} block w-full p-4 text-left hover:border-sage`}>
      {body}
    </button>
  ) : (
    <article className={`${card} p-4`}>{body}</article>
  );
}

function Closet({ looks }: { looks: TripLook[] }) {
  const t = useTranslations("Trips.looks");
  const items = closet(looks);
  return (
    <section className={`${card} p-5`}>
      <h2 className="font-semibold">{t("closetTitle")}</h2>
      <p className="text-sm text-muted">{t("closetHint", { count: items.length })}</p>
      <ul className="mt-3 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
        {items.map((i) => (
          <li key={i.name} className="flex items-center gap-2 border-b border-line py-2 text-sm">
            <span className="flex-1">{i.name}</span>
            <span className="text-xs text-muted">{t("inLooks", { count: i.looks.length })}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Packing({ looks, L }: { looks: TripLook[]; L: ReturnType<typeof useLooks> }) {
  const t = useTranslations("Trips.looks");
  const lines = packingList(looks, L.pack);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const packed = lines.filter((l) => l.packed).length;
  return (
    <section className={`${card} p-5`}>
      <div className="flex items-baseline justify-between">
        <h2 className="font-semibold">{t("packing")}</h2>
        <span className="text-xs text-muted">
          {packed}/{lines.length}
        </span>
      </div>
      <p className="text-xs text-muted">{t("packingHint")}</p>
      {PACK_CATEGORIES.map((c) => {
        const group = lines.filter((l) => l.category === c);
        if (!group.length) return null;
        return (
          <div key={c} className="mt-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted">{t(`pack.${c}`)}</h3>
            <ul>
              {group.map((l) => (
                <li key={l.name} className="group flex items-center gap-2 border-b border-line py-1.5 text-sm last:border-0">
                  <input
                    type="checkbox"
                    checked={l.packed}
                    onChange={(e) => L.setPacked(l.name, l.category, e.target.checked, l.row)}
                    aria-label={l.name}
                    className="h-4 w-4 accent-[var(--sage)]"
                  />
                  <span className={`flex-1 ${l.packed ? "text-muted line-through" : ""}`}>{l.name}</span>
                  {l.looks > 1 && <span className="text-xs text-muted">{t("inLooks", { count: l.looks })}</span>}
                  {l.row?.manual && (
                    <button type="button" aria-label={t("removePiece", { name: l.name })} onClick={() => L.removePackItem(l.row!)} className="h-6 w-6 rounded-full text-muted opacity-0 hover:text-clay focus:opacity-100 group-hover:opacity-100">
                      ×
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      {adding ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            L.setPacked(name, guessCategory(name) as PackCategory, false, null, true);
            setName("");
          }}
          className="mt-3 flex gap-2"
        >
          <input autoFocus value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder={t("addItemPlaceholder")} aria-label={t("addItem")} className={`${field} min-w-0 flex-1`} />
          <button type="button" onClick={() => setAdding(false)} className={ghostBtn}>
            {t("done")}
          </button>
        </form>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="mt-3 w-full rounded-full border border-dashed border-line py-2 text-sm text-ink-soft hover:border-sage">
          + {t("addItem")}
        </button>
      )}
    </section>
  );
}
