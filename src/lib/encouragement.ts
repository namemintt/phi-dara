// Picks one encouragement line per calendar day. The same date always gives
// the same line, so it stays put all day and changes at midnight.
export function dayIndex(date: Date, count: number) {
  const startOfYear = Date.UTC(date.getFullYear(), 0, 1);
  const today = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const dayOfYear = Math.round((today - startOfYear) / 86_400_000);
  // Mix in the year so the order differs from year to year.
  return (dayOfYear + date.getFullYear() * 7) % count;
}

export function greetingKey(date: Date): "morning" | "afternoon" | "evening" {
  const h = date.getHours();
  if (h < 12) return "morning";
  if (h < 18) return "afternoon";
  return "evening";
}
