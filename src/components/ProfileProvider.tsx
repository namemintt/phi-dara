"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/env";
import type { Profile } from "@/lib/profile";
import { PALETTES, applyPalette, applyTheme, readPalette, readTheme, type Palette } from "@/lib/theme";

type ProfilePatch = Partial<Pick<Profile, "name" | "sections" | "reminders" | "appearance" | "money_settings">>;
type SaveProfile = (patch: ProfilePatch) => Promise<string | null>;

const ProfileContext = createContext<Profile | null>(null);
const SaveContext = createContext<SaveProfile>(async () => "Not signed in");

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
        .select("id, name, locale, sections, reminders, onboarded_at, appearance, money_settings")
        .eq("id", data.user.id)
        .single();
      if (cancelled || !row) return;
      setProfile(row as Profile);
      // Use the look saved on the account, so every device matches.
      const look = (row as Profile).appearance;
      if (look?.theme && look.theme !== readTheme()) applyTheme(look.theme);
      if (look?.palette && (PALETTES as readonly string[]).includes(look.palette) && look.palette !== readPalette()) {
        applyPalette(look.palette as Palette);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /** Saves changes from Settings; returns an error message, or null. */
  const save = useCallback<SaveProfile>(
    async (patch) => {
      if (!profile) return "Not signed in";
      const { error } = await createClient().from("profiles").update(patch).eq("id", profile.id);
      if (error) return error.message;
      setProfile({ ...profile, ...patch });
      return null;
    },
    [profile],
  );

  return (
    <ProfileContext.Provider value={profile}>
      <SaveContext.Provider value={save}>{children}</SaveContext.Provider>
    </ProfileContext.Provider>
  );
}

export const useProfile = () => useContext(ProfileContext);
export const useSaveProfile = () => useContext(SaveContext);
