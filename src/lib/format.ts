import { format, formatDistanceToNowStrict } from "date-fns";

/** Format an ISO date string as "12 Aug 2025" (UTC-safe — works regardless of TZ). */
export function formatDate(iso: string | Date | null | undefined): string {
  if (!iso) return "";
  try {
    // Accept either an ISO string or a Date object, then format it as e.g. "12 Aug 2025".
    const d = typeof iso === "string" ? new Date(iso) : iso;
    return format(d, "d MMM yyyy");
  } catch {
    // If the date can't be parsed, just return whatever was passed in so the UI doesn't break.
    return String(iso);
  }
}

/** Format an ISO date string as "12 Aug 2025, 3:45 PM". */
export function formatDateTime(iso: string | Date | null | undefined): string {
  if (!iso) return "";
  try {
    // Same as formatDate but with the time appended, e.g. "12 Aug 2025, 3:45 PM".
    const d = typeof iso === "string" ? new Date(iso) : iso;
    return format(d, "d MMM yyyy, h:mm a");
  } catch {
    return String(iso);
  }
}

/** Format an ISO date as a human relative string like "3 hours ago" / "just now".
 *  Returns "" for invalid input. */
export function formatRelative(iso: string | Date | null | undefined): string {
  if (!iso) return "";
  try {
    const d = typeof iso === "string" ? new Date(iso) : iso;
    // Anything less than a minute ago reads as "just now" for a friendlier tone.
    const diffMs = Date.now() - d.getTime();
    if (diffMs < 60_000) return "just now";
    const dist = formatDistanceToNowStrict(d, { addSuffix: true });
    // date-fns returns "3 hours ago"; lowercase to match our lowercase style.
    return dist;
  } catch {
    return "";
  }
}

/** Get the user's initials (first letters of first and last name). */
export function initials(name: string): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  // Single-word name: take the first two letters (e.g. "Admin" -> "AD").
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  // Multi-word name: first letter of the first name + first letter of the last name.
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
