"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Logo } from "./Logo";
import { LeafIcon, MoonIcon, SparkIcon, SuitcaseIcon, SunIcon, WalletIcon } from "./icons";
import { groupForPath, tripIdFromPath, visibleGroups } from "@/lib/nav";
import { ProfileMenu } from "./ProfileMenu";
import { useProfile, useSaveProfile } from "./ProfileProvider";
import { TodayLabel } from "./TodayLabel";
import { QuickAdd } from "./top/QuickAdd";
import { RemindersPanel } from "./top/RemindersPanel";
import { SearchPanel } from "./top/SearchPanel";
import { applyTheme, readPalette } from "@/lib/theme";


const iconButton =
  "flex h-11 w-11 items-center justify-center rounded-full border border-line bg-card text-ink hover:bg-sage-tint";

export function TopNav() {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  const navGroups = visibleGroups(useProfile()?.sections ?? null);
  const active = groupForPath(pathname, navGroups);
  const save = useSaveProfile();
  const tripId = tripIdFromPath(pathname);

  function toggleTheme() {
    const theme = document.documentElement.classList.contains("dark") ? "light" : "dark";
    applyTheme(theme);
    save({ appearance: { theme, palette: readPalette() } });
  }

  return (
    <header className="flex w-full flex-col gap-4 px-4 pt-5 sm:px-8 lg:px-12">
      <div className="flex items-center gap-6">
        <Logo />
        {/* Group pills: hidden on phones, where they move to the bottom bar */}
        <nav
          aria-label="Sections"
          className="hidden gap-0.5 rounded-full border border-line bg-card p-1 sm:flex"
        >
          {navGroups.map((g) => {
            const on = g.key === active.key;
            return (
              <Link
                key={g.key}
                href={g.tabs[0].href}
                aria-current={on ? "page" : undefined}
                className={`flex h-10 items-center gap-2 rounded-full px-[18px] text-[15px] font-medium ${
                  on ? "bg-ink text-paper" : "text-ink hover:bg-sage-tint"
                }`}
              >
                <GroupIcon group={g.key} />
                {t(g.key)}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <SearchPanel className={`${iconButton} hidden sm:flex`} />
          <QuickAdd className={iconButton} />
          <RemindersPanel className={iconButton} />
          <button aria-label={t("darkMode")} className={iconButton} onClick={toggleTheme}>
            <MoonIcon />
          </button>
          <ProfileMenu />
        </div>
      </div>

      {/* Sub-tabs of the active group; inside a trip, the trip's own tabs */}
      <div className="flex items-end gap-6 overflow-x-auto border-b border-line">
        {tripId ? <TripTabs id={tripId} pathname={pathname} /> : active.tabs.map((tab) => {
          const on = pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={on ? "page" : undefined}
              className={`-mb-px border-b-2 pb-3 text-[15px] ${
                on ? "border-sage font-semibold text-ink" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {t(tab.key)}
            </Link>
          );
        })}
        <span className="ml-auto hidden pb-3 text-sm text-muted sm:block">
          <TodayLabel format="short" />
        </span>
      </div>
    </header>
  );
}

export function BottomBar() {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  const navGroups = visibleGroups(useProfile()?.sections ?? null);
  const active = groupForPath(pathname, navGroups);
  return (
    <nav
      aria-label="Sections"
      className="fixed inset-x-0 bottom-0 flex justify-around border-t border-line bg-card py-2 sm:hidden"
    >
      {navGroups.map((g) => (
        <Link
          key={g.key}
          href={g.tabs[0].href}
          className={`flex min-w-0 flex-1 flex-col items-center gap-1 px-1 py-1 text-center text-xs ${
            g.key === active.key ? "text-sage font-semibold" : "text-muted"
          }`}
        >
          <GroupIcon group={g.key} size={20} />
          {t(g.key)}
        </Link>
      ))}
    </nav>
  );
}

function GroupIcon({ group, size }: { group: string; size?: number }) {
  if (group === "day") return <SunIcon size={size} />;
  if (group === "moneyGoals") return <WalletIcon size={size} />;
  if (group === "social") return <SparkIcon size={size} />;
  if (group === "trips") return <SuitcaseIcon size={size} />;
  return <LeafIcon size={size} />;
}

const TRIP_TABS = [
  { key: "overview", path: "" },
  { key: "itinerary", path: "/itinerary" },
  { key: "outfits", path: null },
  { key: "budget", path: "/budget" },
  { key: "memories", path: null },
] as const;

/** Inside a trip: back to all trips, then the trip's pages. Later phases show as "Soon". */
function TripTabs({ id, pathname }: { id: string; pathname: string }) {
  const t = useTranslations("Trips");
  const base = `/trips/${id}`;
  return (
    <>
      <Link href="/trips" className="-mb-px shrink-0 border-b-2 border-transparent pb-3 text-sm font-medium text-sage">
        ‹ {t("allTrips")}
      </Link>
      <span aria-hidden className="mb-3 h-4 w-px shrink-0 bg-line" />
      {TRIP_TABS.map((tab) => {
        if (tab.path === null) {
          return (
            <span key={tab.key} className="-mb-px flex shrink-0 items-center gap-1.5 border-b-2 border-transparent pb-3 text-[15px] text-muted/70">
              {t(`tab.${tab.key}`)}
              <span className="rounded-full bg-amber/20 px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-ink-soft">{t("soon")}</span>
            </span>
          );
        }
        const href = base + tab.path;
        const on = tab.path === "" ? pathname === base : pathname.startsWith(href);
        return (
          <Link
            key={tab.key}
            href={href}
            aria-current={on ? "page" : undefined}
            className={`-mb-px shrink-0 border-b-2 pb-3 text-[15px] ${
              on ? "border-sage font-semibold text-ink" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {t(`tab.${tab.key}`)}
          </Link>
        );
      })}
    </>
  );
}
