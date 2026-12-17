export type ThemeChoice = "light" | "dark" | "system";

export function readTheme(): ThemeChoice {
  try {
    const v = localStorage.getItem("theme");
    return v === "dark" || v === "system" ? v : "light";
  } catch {
    return "light";
  }
}

export function applyTheme(choice: ThemeChoice) {
  const dark = choice === "dark" || (choice === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  try {
    localStorage.setItem("theme", choice);
  } catch {}
}

export const PALETTES = ["sage", "rose", "ocean", "lavender", "sand", "mocha"] as const;
export type Palette = (typeof PALETTES)[number];

/** Swatch colours for the picker: [light accent, light tint]. */
export const PALETTE_SWATCH: Record<Palette, [string, string]> = {
  sage: ["#4f6f58", "#dce6d8"],
  rose: ["#a14f62", "#f3dde2"],
  ocean: ["#2f6690", "#d6e5f0"],
  lavender: ["#6a55a3", "#e4ddf3"],
  sand: ["#a5582f", "#f2e0cf"],
  mocha: ["#6f5444", "#e8ddd3"],
};

export function readPalette(): Palette {
  try {
    const v = localStorage.getItem("palette");
    return (PALETTES as readonly string[]).includes(v ?? "") ? (v as Palette) : "sage";
  } catch {
    return "sage";
  }
}

export function applyPalette(p: Palette) {
  if (p === "sage") document.documentElement.removeAttribute("data-palette");
  else document.documentElement.setAttribute("data-palette", p);
  try {
    localStorage.setItem("palette", p);
  } catch {}
}
