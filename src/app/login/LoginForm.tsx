"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/env";

const input =
  "mt-1 w-full rounded-xl border border-line bg-paper px-4 py-3 text-ink outline-none focus:border-sage";
const button =
  "mt-4 w-full rounded-full bg-ink px-4 py-3 font-medium text-paper disabled:opacity-50";

export function LoginForm() {
  const t = useTranslations("Login");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const linkFailed = useSearchParams().get("error") === "link";
  const [error, setError] = useState<string | null>(linkFailed ? t("linkError") : null);

  if (!supabaseConfigured) {
    return <p className="mt-6 rounded-xl bg-sage-tint p-4 text-sm text-ink-soft">{t("notConfigured")}</p>;
  }

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: true,
        // Used when the email holds a sign-in link instead of a code
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    setBusy(false);
    if (error) setError(error.message);
    else setSent(true);
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.verifyOtp({ email, token: code, type: "email" });
    setBusy(false);
    if (error) setError(error.message);
    else router.replace("/today");
  }

  return (
    <form onSubmit={sent ? verify : sendCode} className="mt-6">
      <label className="block text-sm font-medium">
        {t("email")}
        <input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={sent}
          className={input}
        />
      </label>
      {sent && (
        <>
          <p className="mt-3 text-sm text-sage">{t("sent")}</p>
          <label className="mt-3 block text-sm font-medium">
            {t("code")}
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className={input}
            />
          </label>
        </>
      )}
      {error && <p className="mt-3 text-sm text-clay">{error}</p>}
      <button type="submit" disabled={busy} className={button}>
        {sent ? t("verify") : t("sendCode")}
      </button>
    </form>
  );
}
