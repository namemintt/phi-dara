"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/env";
import { PROJECT_COLUMNS, type Project } from "@/lib/projects";
import { toKey } from "@/lib/dates";

type ProjectsApi = {
  projects: Project[];
  loaded: boolean;
  error: string | null;
  clearError: () => void;
  addProject: (input: Pick<Project, "name" | "color"> & Partial<Pick<Project, "description" | "due_date">>) => string;
  updateProject: (id: string, patch: Partial<Omit<Project, "id">>) => void;
  removeProject: (id: string) => Promise<void>;
};

const Ctx = createContext<ProjectsApi | null>(null);

/** Loads the person's projects once for every page in the app. */
export function ProjectsProvider({ children }: { children: React.ReactNode }) {
  const supabase = useMemo(() => (supabaseConfigured ? createClient() : null), []);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    supabase
      .from("projects")
      .select(PROJECT_COLUMNS)
      .order("sort_order")
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) setError(error.message);
        else {
          setProjects((data ?? []) as Project[]);
          setLoaded(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [supabase, reloadKey]);

  const check = useCallback(async (res: PromiseLike<{ error: { message: string } | null }>) => {
    const { error } = await res;
    if (error) {
      setError(error.message);
      setReloadKey((k) => k + 1);
    }
  }, []);

  const addProject = useCallback<ProjectsApi["addProject"]>(
    (input) => {
      const project: Project = {
        id: crypto.randomUUID(),
        name: input.name,
        color: input.color,
        description: input.description ?? null,
        due_date: input.due_date ?? null,
        status: "active",
        sort_order: Math.max(0, ...projects.map((p) => p.sort_order)) + 1,
      };
      setProjects((list) => [...list, project]);
      if (supabase) check(supabase.from("projects").insert(project));
      return project.id;
    },
    [supabase, check, projects],
  );

  const updateProject = useCallback<ProjectsApi["updateProject"]>(
    (id, patch) => {
      setProjects((list) => list.map((p) => (p.id === id ? { ...p, ...patch } : p)));
      if (supabase) check(supabase.from("projects").update(patch).eq("id", id));
    },
    [supabase, check],
  );

  const removeProject = useCallback<ProjectsApi["removeProject"]>(
    async (id) => {
      if (!supabase) return;
      setProjects((list) => list.filter((p) => p.id !== id));
      // Tasks stay when a project goes. Undated ones need a date to live
      // outside a project, so they land on today.
      await check(
        supabase.from("tasks").update({ date: toKey(new Date()) }).eq("project_id", id).is("date", null),
      );
      await check(supabase.from("projects").delete().eq("id", id));
    },
    [supabase, check],
  );

  const value = useMemo(
    () => ({ projects, loaded, error, clearError: () => setError(null), addProject, updateProject, removeProject }),
    [projects, loaded, error, addProject, updateProject, removeProject],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useProjects(): ProjectsApi {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useProjects needs <ProjectsProvider>");
  return ctx;
}
