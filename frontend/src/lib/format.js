const MONTH_FORMAT = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" });

/** "2025-12-01" -> "Dec 2025". Parsed as a local date so time zones can't shift the month. */
export function formatMonth(isoDate) {
  if (!isoDate) return "Present";
  const [year, month] = isoDate.split("-").map(Number);
  return MONTH_FORMAT.format(new Date(year, month - 1, 1));
}

/** "Dec 2025 – Apr 2026" or "Jan 2026 – Present". */
export function formatRange(start, end) {
  return `${formatMonth(start)} – ${formatMonth(end)}`;
}