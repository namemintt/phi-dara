"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useProfile, useSaveProfile } from "@/components/ProfileProvider";
import { Toggle } from "@/components/Toggle";
import { GoogleSettings } from "@/components/google/GoogleSettings";
import { createClient } from "@/lib/supabase/client";
import { ALL_SECTIONS, type Profile, type Reminders, type SectionKey } from "@/lib/profile";
import { PALETTES, PALETTE_SWATCH, applyPalette, applyTheme, readPalette, readTheme, type Palette, type ThemeChoice } from "@/lib/theme";

const DEFAULT_REMINDERS: Reminders = { timed: true, missed: true, morningSummary: true, morningTime: "07:30" };
const card = "rounded-[20px] border border-line bg-card p-5 sm:p-6";
const heading = "text-lg font-semibold";

export function SettingsView() {
  const profile = useProfile();
  if (!profile) return <div className="h-96" aria-hidden />;
  return <SettingsForm key={profile.id} profile={profile} />;
}

function SettingsForm({ profile }: { profile: Profile }) {
  const t = useTranslations("Settings");
  const w = useTranslations("Welcome");
  const s = useTranslations("Sections");
  const save = useSaveProfile();
  const router = useRouter();
  const [name, setName] = useState(profile.name ?? "");
  const [sections, setSections] = useState<SectionKey[]>(profile.sections);
  const [reminders, setReminders] = useState<Reminders>({ ...DEFAULT_REMINDERS, ...profile.reminders });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changed =
    (name.trim() || null) !== (profile.name ?? null) ||
    sections.length !== profile.sections.length ||
    sections.some((k) => !profile.sections.includes(k)) ||
    JSON.stringify(reminders) !== JSON.stringify({ ...DEFAULT_REMINDERS, ...profile.reminders });

  useEffect(() => {
    if (!saved) return;
    const id = setTimeout(() => setSaved(false), 2500);
    return () => clearTimeout(id);
  }, [saved]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    // Keep the same order as the welcome steps.
    const ordered = ALL_SECTIONS.filter((k) => sections.includes(k));
    const err = await save({ name: name.trim() || null, sections: ordered, reminders });
    setSaving(false);
    if (err) setError(err);
    else setSaved(true);
  }

  async function signOut() {
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  const toggleSection = (key: SectionKey, on: boolean) =>
    setSections((cur) => (on ? [...cur, key] : cur.filter((k) => k !== key)));

  return (
    <form onSubmit={submit} className="mx-auto flex max-w-3xl flex-col gap-5 pb-24">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{t("title")}</h1>
        <p className="mt-1 text-ink-soft">{t("subtitle")}</p>
      </div>

      <section className={card}>
        <h2 className={heading}>{t("profile")}</h2>
        <label className="mt-4 flex flex-col gap-1.5">
          <span className="text-sm font-medium">{t("name")}</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            placeholder={w("namePlaceholder")}
            className="rounded-xl border border-line bg-paper px-4 py-3 outline-none focus:border-sage"
          />
          <span className="text-sm text-muted">{t("nameHint")}</span>
        </label>
        <div className="mt-5">
          <p className="text-sm font-medium">{t("language")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="rounded-full bg-ink px-4 py-2 text-sm font-medium text-paper">English</span>
            <span className="rounded-full border border-line px-4 py-2 text-sm text-muted">ภาษาไทย</span>
          </div>
          <p className="mt-1.5 text-sm text-muted">{t("languageSoon")}</p>
        </div>
      </section>

      <section className={card}>
        <h2 className={heading}>{t("sections")}</h2>
        <p className="text-sm text-muted">{t("sectionsHint")}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {ALL_SECTIONS.map((key) => (
            <div key={key} className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-paper px-4 py-3">
              <div className="min-w-0">
                <p className="font-semibold">{s(key)}</p>
                <p className="text-sm text-muted">{s(`${key}Hint`)}</p>
              </div>
              <Toggle checked={sections.includes(key)} onChange={(on) => toggleSection(key, on)} label={s(key)} />
            </div>
          ))}
        </div>
      </section>

      <section className={card}>
        <h2 className={heading}>{t("reminders")}</h2>
        <div className="mt-2 divide-y divide-line">
          <Row title={w("timed")} hint={w("timedHint")}>
            <Toggle checked={reminders.timed} onChange={(v) => setReminders({ ...reminders, timed: v })} label={w("timed")} />
          </Row>
          <Row title={w("missed")} hint={w("missedHint")}>
            <Toggle checked={reminders.missed} onChange={(v) => setReminders({ ...reminders, missed: v })} label={w("missed")} />
          </Row>
          <Row title={w("morning")} hint={w("morningHint")}>
            <input
              type="time"
              value={reminders.morningTime}
              disabled={!reminders.morningSummary}
              onChange={(e) => setReminders({ ...reminders, morningTime: e.target.value })}
              aria-label={w("morning")}
              className="rounded-xl border border-line bg-paper px-3 py-2 disabled:opacity-50"
            />
            <Toggle
              checked={reminders.morningSummary}
              onChange={(v) => setReminders({ ...reminders, morningSummary: v })}
              label={w("morning")}
            />
          </Row>
        </div>
      </section>

      <GoogleSettings className={card} />

      <ThemeCard />

      <section className={`${card} flex items-center justify-between gap-4`}>
        <h2 className={heading}>{t("account")}</h2>
        <button
          type="button"
          onClick={signOut}
          className="rounded-full border border-line px-4 py-2 text-sm font-medium text-ink-soft hover:border-clay hover:text-clay"
        >
          {t("signOut")}
        </button>
      </section>

      {/* Save bar stays in view while there are changes */}
      {(changed || saved || error) && (
      <div className="sticky bottom-20 z-10 flex items-center justify-end gap-3 rounded-full border border-line bg-card/95 p-2 pl-5 shadow-lg backdrop-blur sm:bottom-4">
        <p role="status" className={`mr-auto text-sm ${error ? "text-clay" : "text-muted"}`}>
          {error ?? (saved ? t("saved") : changed ? t("unsaved") : "")}
        </p>
        <button
          type="submit"
          disabled={!changed || saving}
          className="rounded-full bg-ink px-5 py-2.5 font-medium text-paper disabled:opacity-40"
        >
          {saving ? t("saving") : t("save")}
        </button>
      </div>
      )}
    </form>
  );
}

function Row({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-4">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        <p className="text-sm text-muted">{hint}</p>
      </div>
      {children}
    </div>
  );
}

const noop = () => () => {};

/** Theme changes right away; it's kept on this device. */
function ThemeCard() {
  const t = useTranslations("Settings");
  const save = useSaveProfile();
  const remember = () => save({ appearance: { theme: readTheme(), palette: readPalette() } });
  const stored = useSyncExternalStore(noop, readTheme, () => null);
  const [choice, setChoice] = useState<ThemeChoice | null>(null);
  const current = choice ?? stored;
  const storedPalette = useSyncExternalStore(noop, readPalette, () => null);
  const [palette, setPalette] = useState<Palette | null>(null);
  const currentPalette = palette ?? storedPalette;
  const options: ThemeChoice[] = ["light", "dark", "system"];
  return (
    <section className={card}>
      <h2 className={heading}>{t("appearance")}</h2>
      <div role="radiogroup" aria-label={t("theme")} className="mt-4 flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={current === o}
            onClick={() => {
              setChoice(o);
              applyTheme(o);
            }}
            className={`rounded-full px-4 py-2 text-sm font-medium ${
              current === o ? "bg-ink text-paper" : "border border-line text-ink-soft hover:bg-sage-tint"
            }`}
          >
            {t(o)}
          </button>
        ))}
      </div>

      <p className="mt-6 text-sm font-medium">{t("colors")}</p>
      <div role="radiogroup" aria-label={t("colors")} className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-6">
        {PALETTES.map((p) => {
          const on = currentPalette === p;
          const [accent, tint] = PALETTE_SWATCH[p];
          return (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                setPalette(p);
                applyPalette(p);
                remember();
              }}
              className={`flex flex-col items-center gap-2 rounded-2xl border p-3 text-sm ${
                on ? "border-ink bg-paper font-semibold" : "border-line hover:bg-paper"
              }`}
            >
              <span className="relative h-10 w-10 overflow-hidden rounded-full" style={{ background: tint }} aria-hidden>
                <span className="absolute inset-y-0 right-0 w-1/2" style={{ background: accent }} />
              </span>
              {t(`palette_${p}`)}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-muted">{t("themeAccount")}</p>
    </section>
  );
}
