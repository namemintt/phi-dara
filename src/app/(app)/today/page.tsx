import { PhasePlaceholder } from "@/components/PhasePlaceholder";
import { TodayHeader } from "@/components/TodayHeader";

export default function TodayPage() {
  return (
    <div className="flex flex-col gap-8">
      <section className="rounded-[var(--radius-card)] border border-line bg-card p-8">
        {/* The user's name comes from their profile once sign-in is wired up */}
        <TodayHeader name="there" />
      </section>
      <PhasePlaceholder phase="Phase 3" />
    </div>
  );
}
