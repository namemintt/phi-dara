import { useTranslations } from "next-intl";

export function PhasePlaceholder({ phase }: { phase: string }) {
  const t = useTranslations("Phase");
  return (
    <section className="rounded-[var(--radius-card)] border border-dashed border-line bg-card p-8">
      <p className="text-sm font-semibold text-sage">{t("comingSoon", { phase })}</p>
      <p className="mt-2 text-ink-soft">{t("placeholder", { phase })}</p>
    </section>
  );
}
