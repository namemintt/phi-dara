"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/env";

const input =
  "mt-1 w-full rounded-xl border border-line bg-paper px-4 py-3 text-ink outline-none focus:border-sage";
const button =
  "mt-5 w-full rounded-full bg-ink px-4 py-3 font-medium text-paper disabled:opacity-50";

export function LoginForm() {
  const t = useTranslations("Login");
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<"signIn" | "signUp">(
    params.get("mode") === "signup" ? "signUp" : "signIn",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(
    params.get("error") === "link" ? t("linkError") : null,
  );

  if (!supabaseConfigured) {
    return <p className="mt-6 rounded-xl bg-sage-tint p-4 text-sm text-ink-soft">{t("notConfigured")}</p>;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const supabase = createClient();

    if (mode === "signIn") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) setError(error.message === "Invalid login credentials" ? t("badLogin") : error.message);
      else router.replace("/today");
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setBusy(false);
    if (error) setError(error.message);
    // With email confirmation on, there is no session until the link is opened.
    else if (data.session) router.replace("/welcome");
    else setSentTo(email);
  }

  if (sentTo) {
    return <p className="mt-6 rounded-xl bg-sage-tint p-4 text-sm text-ink-soft">{t("checkEmail", { email: sentTo })}</p>;
  }

  const signUp = mode === "signUp";
  return (
    <>
      <h1 className="mt-6 text-2xl font-semibold">{signUp ? t("signUpTitle") : t("signInTitle")}</h1>
      <p className="mt-1 text-sm text-muted">{signUp ? t("signUpSubtitle") : t("signInSubtitle")}</p>
      <form onSubmit={submit} className="mt-6 flex flex-col gap-3">
        <label className="block text-sm font-medium">
          {t("email")}
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={input}
          />
        </label>
        <label className="block text-sm font-medium">
          {t("password")}
          <input
            type="password"
            required
            minLength={8}
            autoComplete={signUp ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={input}
          />
          {signUp && <span className="mt-1 block text-xs font-normal text-muted">{t("passwordHint")}</span>}
        </label>
        {error && <p className="text-sm text-clay">{error}</p>}
        <button type="submit" disabled={busy} className={button}>
          {signUp ? t("signUp") : t("signIn")}
        </button>
      </form>
      <button
        type="button"
        onClick={() => {
          setMode(signUp ? "signIn" : "signUp");
          setError(null);
        }}
        className="mt-4 w-full text-center text-sm text-sage hover:underline"
      >
        {signUp ? t("toSignIn") : t("toSignUp")}
      </button>
    </>
  );
}
