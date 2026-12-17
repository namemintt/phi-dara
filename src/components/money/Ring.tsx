/** A progress ring; `value` is 0–1 (more than 1 shows full, in the warning colour). */
/** `calm` keeps it sage all the way, for goals where more is fine. */
export function Ring({ value, size = 150, calm = false, children }: { value: number | null; size?: number; calm?: boolean; children?: React.ReactNode }) {
  const stroke = Math.max(4, Math.min(10, size / 10));
  const r = size / 2 - stroke;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value ?? 0));
  const color = calm ? "var(--sage)" : value === null ? "var(--line)" : value > 1 ? "var(--clay)" : value > 0.8 ? "var(--amber)" : "var(--sage)";
  return (
    <div className="relative flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} aria-hidden className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--sage-tint)" strokeWidth={stroke} />
        {value !== null && v > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${c * v} ${c}`}
          />
        )}
      </svg>
      <div className="absolute flex flex-col items-center text-center">{children}</div>
    </div>
  );
}
