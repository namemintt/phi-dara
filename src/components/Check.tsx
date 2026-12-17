"use client";

/** Round-cornered tick box used by tasks, routine steps and habits. */
export function Check({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 ${
        checked ? "border-sage bg-sage text-white dark:text-paper" : "border-line hover:border-sage"
      }`}
    >
      {checked && (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" aria-hidden>
          <path d="M5 12l5 5 9-10" />
        </svg>
      )}
    </button>
  );
}
