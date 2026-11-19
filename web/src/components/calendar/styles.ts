import type { CalKind } from "./model";

export const KIND: Record<CalKind, { label: string; block: string; dot: string; text: string }> = {
  confirmed: { label: "Confirmée", block: "bg-emerald-soft border-l-emerald border-y-emerald/15 border-r-emerald/15", dot: "bg-emerald", text: "text-[#0f7a59]" },
  moved: { label: "Déplacée", block: "bg-info-soft border-l-info border-y-info/15 border-r-info/15", dot: "bg-info", text: "text-info" },
  cancelled: { label: "Annulée", block: "bg-danger-soft/50 border-l-danger/50 border-y-danger/10 border-r-danger/10 opacity-75 [&_.cal-title]:line-through", dot: "bg-danger/60", text: "text-danger" },
  pending: { label: "En attente de validation", block: "bg-amber-soft/70 border-dashed border-amber/70 border-l-amber", dot: "bg-amber", text: "text-[#9a5a12]" },
  external: { label: "Occupé — hors agent", block: "bg-soft/80 border-l-mute border-y-line border-r-line", dot: "bg-mute", text: "text-slate" },
};

export const KIND_ORDER: CalKind[] = ["confirmed", "moved", "pending", "cancelled", "external"];

const ADVISOR_TINTS = [
  { dot: "bg-gold", chip: "bg-gold-soft text-[#8a6a2f] ring-gold/30" },
  { dot: "bg-info", chip: "bg-info-soft text-info ring-info/25" },
  { dot: "bg-emerald", chip: "bg-emerald-soft text-[#0f7a59] ring-emerald/25" },
  { dot: "bg-midnight-2", chip: "bg-soft text-midnight ring-midnight/20" },
  { dot: "bg-amber", chip: "bg-amber-soft text-[#9a5a12] ring-amber/25" },
];

export const advisorTint = (advisors: string[], name: string) => {
  const i = advisors.indexOf(name);
  return ADVISOR_TINTS[(i < 0 ? advisors.length : i) % ADVISOR_TINTS.length]!;
};
