// Modèle du calendrier : événements Google + propositions de visite en attente de validation.
// Dakar = UTC+0 sans heure d'été : les calculs de dates se font en UTC.
import type { CalendarResponse } from "@/lib/types";

export type CalView = "day" | "week" | "month" | "agenda";
export type CalKind = "confirmed" | "moved" | "cancelled" | "pending" | "external";

export interface CalItem {
  id: string;
  kind: CalKind;
  title: string;
  advisor: string;
  start: Date;
  end: Date;
  allDay: boolean;
  location: string | null;
  propertyId: string | null;
  clientEmail: string | null;
  htmlLink: string | null;
  threadId: string | null;
  /** Déplacement / annulation proposé par l'agent, en attente d'un conseiller. */
  pendingChange: { tool: string; threadId: string; args: Record<string, unknown> } | null;
}

const VISIT_MS = 45 * 60_000;
const str = (v: unknown) => (typeof v === "string" && v ? v : null);

export function toItems(data: CalendarResponse): CalItem[] {
  const events: CalItem[] = data.events.map((e) => ({
    id: e.event_id,
    kind: !e.from_agent ? (e.cancelled ? "cancelled" : "external") : e.status,
    title: e.title,
    advisor: e.advisor,
    start: new Date(e.start),
    end: new Date(e.end),
    allDay: e.all_day,
    location: e.location,
    propertyId: e.property_id,
    clientEmail: e.client_email,
    htmlLink: e.html_link,
    threadId: e.pending_change?.thread_id ?? null,
    pendingChange: e.pending_change ? { tool: e.pending_change.tool, threadId: e.pending_change.thread_id, args: e.pending_change.args } : null,
  }));
  const proposals: CalItem[] = data.proposals.flatMap((p) => {
    const debut = str(p.args.debut);
    if (!debut) return [];
    const start = new Date(debut);
    if (Number.isNaN(start.getTime())) return [];
    const bien = str(p.args.bien_id);
    return [{
      id: `proposal-${p.call_id}`,
      kind: "pending" as const,
      title: `Visite ${bien ?? ""} (proposée)`.replace("  ", " "),
      advisor: str(p.args.conseiller) ?? "À attribuer",
      start,
      end: new Date(start.getTime() + VISIT_MS),
      allDay: false,
      location: str(p.args.adresse_bien),
      propertyId: bien,
      clientEmail: str(p.args.client_email),
      htmlLink: null,
      threadId: p.thread_id,
      pendingChange: null,
    }];
  });
  return [...events, ...proposals].sort((a, b) => a.start.getTime() - b.start.getTime());
}

// ------------------------------------------------------------ dates (UTC = Dakar)
export const DAY_MS = 86_400_000;
export const startOfDay = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY_MS);
export const dayKey = (d: Date) => d.toISOString().slice(0, 10);
export const sameDay = (a: Date, b: Date) => dayKey(a) === dayKey(b);
export const startOfWeek = (d: Date) => addDays(startOfDay(d), -((d.getUTCDay() + 6) % 7));
const naive = (d: Date) => d.toISOString().slice(0, 19);

export function rangeFor(view: CalView, anchor: Date): { start: Date; end: Date; days: Date[] } {
  let start: Date;
  let n: number;
  if (view === "day") {
    start = startOfDay(anchor);
    n = 1;
  } else if (view === "week") {
    start = startOfWeek(anchor);
    n = 7;
  } else if (view === "agenda") {
    start = startOfDay(anchor);
    n = 14;
  } else {
    start = startOfWeek(new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), 1)));
    n = 42;
  }
  return { start, end: addDays(start, n), days: Array.from({ length: n }, (_, i) => addDays(start, i)) };
}

export const queryRange = (r: { start: Date; end: Date }) => ({ start: naive(r.start), end: naive(r.end) });

export function shift(view: CalView, anchor: Date, dir: 1 | -1): Date {
  if (view === "day") return addDays(anchor, dir);
  if (view === "week") return addDays(anchor, 7 * dir);
  if (view === "agenda") return addDays(anchor, 14 * dir);
  return new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + dir, 1));
}

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Dakar", ...o });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function rangeTitle(view: CalView, anchor: Date): string {
  if (view === "day") return cap(fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(anchor));
  if (view === "month") return cap(fmt({ month: "long", year: "numeric" }).format(anchor));
  const { start, end } = rangeFor(view, anchor);
  const last = addDays(end, -1);
  const sameMonth = start.getUTCMonth() === last.getUTCMonth();
  const a = fmt(sameMonth ? { day: "numeric" } : { day: "numeric", month: "short" }).format(start);
  return `${a} – ${fmt({ day: "numeric", month: "long", year: "numeric" }).format(last)}`;
}

export const itemsOnDay = (items: CalItem[], day: Date) => {
  const s = day.getTime();
  const e = s + DAY_MS;
  return items.filter((it) => it.start.getTime() < e && it.end.getTime() > s);
};
