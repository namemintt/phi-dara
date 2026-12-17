import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  const t = useTranslations("Login");
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-[var(--radius-card)] border border-line bg-card p-8">
        <Logo />
        <h1 className="mt-6 text-2xl font-semibold">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
