// Crescent moon + small star (ดารา = star). Wordmark in spaced caps.
export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
        <defs>
          <mask id="phi-dara-crescent">
            <rect width="36" height="36" fill="white" />
            <circle cx="9" cy="16" r="13" fill="black" />
          </mask>
        </defs>
        {/* Cut-out mask, so the crescent works on any background */}
        <circle cx="16" cy="19" r="14" fill="var(--moon)" mask="url(#phi-dara-crescent)" />
        <path
          d="M28 4l1.4 3.6L33 9l-3.6 1.4L28 14l-1.4-3.6L23 9l3.6-1.4z"
          fill="var(--sage)"
        />
      </svg>
      <span className="text-[17px] font-semibold tracking-[0.18em]">PHI DARA</span>
    </div>
  );
}
