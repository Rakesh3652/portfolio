/** Public copy of the resume (includes the phone number, by choice), served from /public. */
export const RESUME_URL = "/Rakesh_Prajapati_Resume.pdf";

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

const RELATIVE = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** "2026-12-09T10:00:00Z" -> "3 hours ago". */
export function timeAgo(isoTimestamp) {
  if (!isoTimestamp) return "";
  const seconds = Math.round((new Date(isoTimestamp).getTime() - Date.now()) / 1000);
  const units = [
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return RELATIVE.format(Math.round(seconds / size), unit);
  }
  return "just now";
}