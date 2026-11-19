// Formatage (fr-FR, heure de Dakar). Aucune donnée n'est inventée : valeurs absentes → « — ».
export const TZ = "Africa/Dakar";

const fcfa = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
export const formatFcfa = (n: number) => `${fcfa.format(n)} F CFA`;
export const formatNumber = (n: number) => fcfa.format(n);

const dateTime = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const dateOnly = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, weekday: "short", day: "2-digit", month: "short" });
const timeOnly = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
const full = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, dateStyle: "full", timeStyle: "short" });

export const fromTs = (ts: number) => new Date(ts * 1000);
export const formatDateTime = (d: Date | number | string) => dateTime.format(toDate(d));
export const formatDate = (d: Date | number | string) => dateOnly.format(toDate(d));
export const formatTime = (d: Date | number | string) => timeOnly.format(toDate(d));
export const formatFull = (d: Date | number | string) => full.format(toDate(d));

export function toDate(d: Date | number | string): Date {
  if (d instanceof Date) return d;
  if (typeof d === "number") return fromTs(d);
  return new Date(d);
}

const rtf = new Intl.RelativeTimeFormat("fr-FR", { numeric: "auto" });
export function formatRelative(d: Date | number | string, now = Date.now()): string {
  const diff = (toDate(d).getTime() - now) / 1000;
  const abs = Math.abs(diff);
  if (abs < 45) return "à l'instant";
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), "day");
  return formatDate(d);
}

export function formatDuration(s: number): string {
  if (s < 1) return `${Math.round(s * 1000)} ms`;
  if (s < 60) return `${s.toFixed(1)} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ${Math.round(s % 60)} s`;
  const h = Math.floor(m / 60);
  return `${h} h ${m % 60} min`;
}

/** « Nom <email> » → { name, email } */
export function parseAddress(raw: string | null | undefined): { name: string; email: string } {
  if (!raw) return { name: "—", email: "" };
  const m = raw.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  if (m) return { name: (m[1] ?? "").trim() || (m[2] ?? ""), email: m[2] ?? "" };
  return { name: raw.trim(), email: raw.trim() };
}

export const initials = (name: string) =>
  name
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "?";
