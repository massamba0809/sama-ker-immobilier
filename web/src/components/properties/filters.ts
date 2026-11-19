import type { Property } from "@/lib/types";

export type Availability = "all" | "available" | "unavailable";
export type SortKey = "loyer-asc" | "loyer-desc" | "pieces-desc" | "ref";
export type View = "grid" | "list";

export interface Filters {
  q: string;
  type: string;
  quartier: string;
  budget: number | null;
  pieces: number | null;
  dispo: Availability;
  sort: SortKey;
  view: View;
}

export const norm = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/œ/g, "oe").toLowerCase();

const num = (v: string | null) => (v && /^\d+$/.test(v) ? Number(v) : null);

export function readFilters(sp: URLSearchParams): Filters {
  const dispo = sp.get("dispo");
  const sort = sp.get("tri");
  return {
    q: sp.get("q") ?? "",
    type: sp.get("type") ?? "",
    quartier: sp.get("quartier") ?? "",
    budget: num(sp.get("budget")),
    pieces: num(sp.get("pieces")),
    dispo: dispo === "available" || dispo === "unavailable" ? dispo : "all",
    sort: sort === "loyer-desc" || sort === "pieces-desc" || sort === "ref" ? sort : "loyer-asc",
    view: sp.get("vue") === "liste" ? "list" : "grid",
  };
}

export function writeFilters(f: Filters): URLSearchParams {
  const sp = new URLSearchParams();
  if (f.q) sp.set("q", f.q);
  if (f.type) sp.set("type", f.type);
  if (f.quartier) sp.set("quartier", f.quartier);
  if (f.budget != null) sp.set("budget", String(f.budget));
  if (f.pieces != null) sp.set("pieces", String(f.pieces));
  if (f.dispo !== "all") sp.set("dispo", f.dispo);
  if (f.sort !== "loyer-asc") sp.set("tri", f.sort);
  if (f.view === "list") sp.set("vue", "liste");
  return sp;
}

export const hasActiveFilters = (f: Filters) => !!(f.q || f.type || f.quartier || f.budget != null || f.pieces != null || f.dispo !== "all");

export function applyFilters(items: Property[], f: Filters): Property[] {
  const q = norm(f.q.trim());
  const out = items.filter((b) => {
    if (q && !norm(`${b.id} ${b.quartier} ${b.adresse} ${b.type}`).includes(q)) return false;
    if (f.type && b.type !== f.type) return false;
    if (f.quartier && b.quartier !== f.quartier) return false;
    if (f.budget != null && b.loyer > f.budget) return false;
    if (f.pieces != null && b.pieces < f.pieces) return false;
    if (f.dispo === "available" && !b.disponible) return false;
    if (f.dispo === "unavailable" && b.disponible) return false;
    return true;
  });
  const cmp: Record<SortKey, (a: Property, b: Property) => number> = {
    "loyer-asc": (a, b) => a.loyer - b.loyer || a.id.localeCompare(b.id),
    "loyer-desc": (a, b) => b.loyer - a.loyer || a.id.localeCompare(b.id),
    "pieces-desc": (a, b) => b.pieces - a.pieces || a.loyer - b.loyer,
    ref: (a, b) => a.id.localeCompare(b.id),
  };
  return out.sort(cmp[f.sort]);
}

export const uniq = (xs: string[]) => [...new Set(xs)].sort((a, b) => a.localeCompare(b, "fr"));
