/**
 * The day's progress as a moon: a thin crescent at 0%, full at 100%.
 * `value` is 0–1, or null when nothing is planned (a faint outline).
 */
export function MoonProgress({ value, size = 120, id }: { value: number | null; size?: number; id: string }) {
  const r = 46;
  const p = value ?? 0;
  // The shadow disc slides off to the right as the day fills up.
  const shift = r * Math.max(0.3, 2 * p);
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <defs>
        <mask id={id}>
          <rect width="100" height="100" fill="white" />
          {p < 1 && <circle cx={50 + shift} cy={50} r={r + 1} fill="black" />}
        </mask>
        <radialGradient id={`${id}-glow`} cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="var(--moon)" />
          <stop offset="100%" stopColor="var(--amber)" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r={r} fill="var(--sage-tint)" />
      {value !== null && <circle cx="50" cy="50" r={r} fill={`url(#${id}-glow)`} mask={`url(#${id})`} />}
    </svg>
  );
}
