// Numbers, dates and words, written the same way everywhere.
export const num = (n) => Number(n || 0).toLocaleString("en-US");
export const plural = (n, one, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
export const pct = (x) => `${Math.round((x || 0) * 100)}%`;

export function date(t, opts = { day: "numeric", month: "short", year: "numeric" }) {
  if (!t) return "";
  const d = typeof t === "string" && /^\d{4}-\d{2}-\d{2}$/.test(t) ? new Date(`${t}T00:00:00Z`) : new Date(t);
  return isNaN(d) ? String(t) : d.toLocaleDateString("en-GB", { timeZone: typeof t === "string" && t.length === 10 ? "UTC" : undefined, ...opts });
}

export function dateTime(t) {
  const d = new Date(t);
  return isNaN(d) ? "" : d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** "3 hours ago", "yesterday", "12 Mar". */
export function ago(t, now = Date.now()) {
  const s = (now - new Date(t).getTime()) / 1000;
  if (!isFinite(s)) return "";
  if (s < 60) return "just now";
  if (s < 3600) return plural(Math.floor(s / 60), "minute") + " ago";
  if (s < 86400) return plural(Math.floor(s / 3600), "hour") + " ago";
  if (s < 2 * 86400) return "yesterday";
  if (s < 7 * 86400) return plural(Math.floor(s / 86400), "day") + " ago";
  return date(t);
}
