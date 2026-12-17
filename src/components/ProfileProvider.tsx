"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/env";
import type { Profile } from "@/lib/profile";

const ProfileContext = createContext<Profile | null>(null);

/** Loads the signed-in person's profile once for every page in the app. */
export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    if (!supabaseConfigured) return;
    const supabase = createClient();
    let cancelled = false;
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: row } = await supabase
        .from("profiles")
        .select("id, name, locale, sections, reminders, onboarded_at")
        .eq("id", data.user.id)
        .single();
      if (!cancelled && row) setProfile(row as Profile);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return <ProfileContext.Provider value={profile}>{children}</ProfileContext.Provider>;
}

export const useProfile = () => useContext(ProfileContext);
