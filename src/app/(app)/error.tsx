"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("Errors");
  return (
    <div className="mx-auto mt-10 flex max-w-md flex-col items-center gap-3 rounded-[24px] border border-line bg-card p-8 text-center">
      <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
      <p className="text-ink-soft">{t("body")}</p>
      <div className="mt-3 flex gap-2">
        <button onClick={reset} className="rounded-full bg-ink px-5 py-2.5 font-medium text-paper">
          {t("retry")}
        </button>
        <Link href="/today" className="rounded-full border border-line px-5 py-2.5 font-medium text-ink-soft">
          {t("home")}
        </Link>
      </div>
    </div>
  );
}
