"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Toggle } from "@/components/Toggle";
import { createClient } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/env";
import { ALL_SECTIONS, type Reminders, type SectionKey } from "@/lib/profile";

const TOTAL = 4;
const primary = "rounded-full bg-ink px-6 py-3 font-medium text-paper disabled:opacity-50";
const quiet = "rounded-full px-4 py-3 font-medium text-ink-soft hover:text-ink";

// Lit part of the moon grows with each step.
function MoonStep({ step }: { step: number }) {
  const cut = 16 - step * 5; // the shadow slides away as steps advance
  return (
    <svg width="56" height="56" viewBox="0 0 36 36" aria-hidden="true" className="mx-auto">
      <defs>
        <mask id="welcome-moon">
          <rect width="36" height="36" fill="white" />
          <circle cx={cut} cy="16" r="13" fill="black" />
        </mask>
      </defs>
      <circle cx="18" cy="18" r="14" fill="var(--line)" />
      <circle cx="18" cy="18" r="14" fill="var(--moon)" mask="url(#welcome-moon)" />
    </svg>
  );
}

export function WelcomeSteps() {
  const t = useTranslations("Welcome");
  const s = useTranslations("Sections");
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [sections, setSections] = useState<SectionKey[]>(ALL_SECTIONS);
  const [reminders, setReminders] = useState<Reminders>({
    timed: true,
    missed: true,
    morningSummary: true,
    morningTime: "07:30",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pre-fill the name if the profile already has one.
  useEffect(() => {
    if (!supabaseConfigured) return;
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: row } = await supabase.from("profiles").select("name").eq("id", data.user.id).single();
      if (row?.name) setName((n) => n || row.name);
    });
  }, []);

  async function finish() {
    setSaving(true);
    setError(null);
    const supabase = createClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      router.replace("/login");
      return;
    }
    const { error } = await supabase
      .from("profiles")
      .update({
        name: name.trim() || null,
        locale: "en",
        sections,
        reminders,
        onboarded_at: new Date().toISOString(),
      })
      .eq("id", data.user.id);
    if (error) {
      setSaving(false);
      setError(error.message);
      return;
    }
    router.replace("/today");
  }

  const toggleSection = (key: SectionKey, on: boolean) =>
    setSections((cur) => (on ? [...cur, key] : cur.filter((k) => k !== key)));

  const next = () => (step < TOTAL ? setStep(step + 1) : finish());
  const wide = step === 3;

  return (
    <section
      className={`mt-8 w-full rounded-[24px] border border-line bg-card p-6 sm:p-10 ${
        wide ? "max-w-3xl" : "max-w-xl"
      }`}
    >
      <p className="text-sm font-medium text-muted">{t("step", { n: step, total: TOTAL })}</p>
      <div className="mt-3 grid grid-cols-4 gap-2" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={`h-1.5 rounded-full ${i <= step ? "bg-sage" : "bg-line"}`} />
        ))}
      </div>

      <div className="mt-8">
        {!wide && <MoonStep step={step} />}

        {step === 1 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              next();
            }}
          >
            <h1 className="mt-6 text-3xl font-bold tracking-tight">{t("nameTitle")}</h1>
            <p className="mt-2 text-ink-soft">{t("nameBody")}</p>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("namePlaceholder")}
              maxLength={40}
              autoComplete="given-name"
              className="mt-6 w-full rounded-2xl border border-line bg-paper px-5 py-4 text-center text-lg outline-none focus:border-sage"
            />
          </form>
        )}

        {step === 2 && (
          <>
            <h1 className="mt-6 text-3xl font-bold tracking-tight">{t("langTitle")}</h1>
            <p className="mt-2 text-ink-soft">{t("langBody")}</p>
            <div className="mt-6 flex flex-col gap-3">
              <div className="flex items-center justify-between rounded-2xl bg-ink px-5 py-4 text-paper">
                <span className="text-lg font-semibold">English</span>
                <span className="text-sm">EN</span>
              </div>
              <div className="flex items-center justify-between rounded-2xl border border-line bg-paper px-5 py-4 text-muted">
                <span className="text-lg font-semibold">ภาษาไทย</span>
                <span className="text-sm">{t("langSoon")}</span>
              </div>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h1 className="text-3xl font-bold tracking-tight">{t("sectionsTitle")}</h1>
            <p className="mt-2 text-ink-soft">{t("sectionsBody")}</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <SectionRow title={s("today")} hint={t("alwaysOn")} checked disabled label={s("today")} />
              {ALL_SECTIONS.map((key) => (
                <SectionRow
                  key={key}
                  title={s(key)}
                  hint={s(`${key}Hint`)}
                  checked={sections.includes(key)}
                  onChange={(on) => toggleSection(key, on)}
                  label={s(key)}
                />
              ))}
              <SectionRow title={s("money")} hint={t("soon")} checked={false} disabled label={s("money")} />
              <SectionRow title={s("social")} hint={t("soon")} checked={false} disabled label={s("social")} />
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <h1 className="mt-6 text-3xl font-bold tracking-tight">{t("remindersTitle")}</h1>
            <p className="mt-2 text-ink-soft">{t("remindersBody")}</p>
            <div className="mt-6 divide-y divide-line border-y border-line">
              <ReminderRow
                title={t("timed")}
                hint={t("timedHint")}
                checked={reminders.timed}
                onChange={(v) => setReminders({ ...reminders, timed: v })}
              />
              <ReminderRow
                title={t("missed")}
                hint={t("missedHint")}
                checked={reminders.missed}
                onChange={(v) => setReminders({ ...reminders, missed: v })}
              />
              <ReminderRow
                title={t("morning")}
                hint={t("morningHint")}
                checked={reminders.morningSummary}
                onChange={(v) => setReminders({ ...reminders, morningSummary: v })}
              >
                <input
                  type="time"
                  value={reminders.morningTime}
                  disabled={!reminders.morningSummary}
                  onChange={(e) => setReminders({ ...reminders, morningTime: e.target.value })}
                  aria-label={t("morning")}
                  className="rounded-xl border border-line bg-paper px-3 py-2 disabled:opacity-50"
                />
              </ReminderRow>
            </div>
          </>
        )}
      </div>

      {error && <p className="mt-4 text-sm text-clay">{error}</p>}

      <div className="mt-8 flex items-center justify-between gap-3">
        {step > 1 ? (
          <button type="button" className={quiet} onClick={() => setStep(step - 1)}>
            {t("back")}
          </button>
        ) : (
          <button type="button" className={quiet} onClick={() => setStep(2)}>
            {t("skip")}
          </button>
        )}
        <button type="button" className={primary} disabled={saving} onClick={next}>
          {saving ? t("saving") : step === TOTAL ? t("done") : t("next")}
        </button>
      </div>
    </section>
  );
}

function SectionRow(props: {
  title: string;
  hint: string;
  checked: boolean;
  disabled?: boolean;
  onChange?: (v: boolean) => void;
  label: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-paper px-5 py-4">
      <div>
        <p className="font-semibold">{props.title}</p>
        <p className="text-sm text-muted">{props.hint}</p>
      </div>
      <Toggle checked={props.checked} disabled={props.disabled} onChange={props.onChange} label={props.label} />
    </div>
  );
}

function ReminderRow(props: {
  title: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-4 py-4">
      <div className="flex-1">
        <p className="font-semibold">{props.title}</p>
        <p className="text-sm text-muted">{props.hint}</p>
      </div>
      {props.children}
      <Toggle checked={props.checked} onChange={props.onChange} label={props.title} />
    </div>
  );
}
