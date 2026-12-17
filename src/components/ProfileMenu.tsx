"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useProfile } from "./ProfileProvider";

export function ProfileMenu() {
  const t = useTranslations("Nav");
  const profile = useProfile();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const initial = (profile?.name?.trim()?.[0] ?? "•").toUpperCase();

  async function signOut() {
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="relative">
      <button
        aria-label={t("profile")}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex h-11 w-11 items-center justify-center rounded-full bg-sage font-semibold text-paper"
      >
        {initial}
      </button>
      {open && (
        <div className="absolute right-0 top-13 z-10 min-w-44 rounded-2xl border border-line bg-card p-2 shadow-lg">
          {profile?.name && <p className="px-3 py-2 text-sm font-semibold">{profile.name}</p>}
          <Link
            href="/settings"
            onClick={() => setOpen(false)}
            className="block w-full rounded-xl px-3 py-2 text-left text-sm text-ink-soft hover:bg-sage-tint"
          >
            {t("settings")}
          </Link>
          <button
            onClick={signOut}
            className="w-full rounded-xl px-3 py-2 text-left text-sm text-ink-soft hover:bg-sage-tint"
          >
            {t("signOut")}
          </button>
        </div>
      )}
    </div>
  );
}
