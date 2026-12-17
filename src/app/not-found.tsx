import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/Logo";

export default async function NotFound() {
  const t = await getTranslations("Errors");
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <Logo />
      <h1 className="mt-4 text-3xl font-bold tracking-tight">{t("notFoundTitle")}</h1>
      <p className="text-ink-soft">{t("notFoundBody")}</p>
      <Link href="/today" className="mt-2 rounded-full bg-ink px-5 py-2.5 font-medium text-paper">
        {t("home")}
      </Link>
    </main>
  );
}
