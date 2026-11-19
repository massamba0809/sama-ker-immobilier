import { cn } from "@/lib/cn";
import type { Tone } from "@/lib/labels";

const color: Record<Tone, string> = {
  success: "bg-emerald",
  running: "bg-emerald",
  warning: "bg-amber",
  danger: "bg-danger",
  info: "bg-info",
  neutral: "bg-mute",
  gold: "bg-gold",
};
const rgb: Partial<Record<Tone, string>> = { warning: "201 122 30", danger: "184 67 47", info: "58 110 165", success: "21 155 114", running: "21 155 114" };

export function StatusDot({ tone, pulse, size = "md" }: { tone: Tone; pulse?: boolean; size?: "sm" | "md" }) {
  return (
    <span
      aria-hidden
      style={pulse ? ({ "--ring-rgb": rgb[tone] ?? "21 155 114" } as React.CSSProperties) : undefined}
      className={cn("inline-block shrink-0 rounded-full", size === "sm" ? "size-1.5" : "size-2", color[tone], pulse && "animate-pulse-ring")}
    />
  );
}
