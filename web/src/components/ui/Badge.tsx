import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { Tone } from "@/lib/labels";
import { StatusDot } from "./StatusDot";

export const toneClass: Record<Tone, string> = {
  success: "bg-emerald-soft text-[#0f7a59] ring-emerald/15",
  warning: "bg-amber-soft text-[#9a5a12] ring-amber/20",
  danger: "bg-danger-soft text-danger ring-danger/15",
  info: "bg-info-soft text-info ring-info/15",
  neutral: "bg-soft/80 text-slate ring-slate/10",
  running: "bg-emerald-soft text-[#0f7a59] ring-emerald/15",
  gold: "bg-gold-soft text-[#8a6a2f] ring-gold/25",
};

export function Badge({ tone = "neutral", dot, children, className }: { tone?: Tone; dot?: boolean; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-medium ring-1 ring-inset whitespace-nowrap", toneClass[tone], className)}>
      {dot && <StatusDot tone={tone} pulse={tone === "running" || tone === "warning"} size="sm" />}
      {children}
    </span>
  );
}
