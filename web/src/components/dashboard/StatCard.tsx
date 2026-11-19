import type { LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/cn";
import { fadeUp } from "@/lib/motion";

export function StatCard({
  icon: Icon,
  label,
  value,
  caption,
  loading,
  unavailable,
  accent = "navy",
}: {
  icon: LucideIcon;
  label: string;
  value: number | null | undefined;
  caption?: ReactNode;
  loading?: boolean;
  unavailable?: string | null;
  accent?: "navy" | "emerald" | "amber" | "gold" | "info";
}) {
  const tint = {
    navy: "bg-midnight/[0.06] text-midnight",
    emerald: "bg-emerald-soft text-emerald",
    amber: "bg-amber-soft text-amber",
    gold: "bg-gold-soft text-[#9b7a3d]",
    info: "bg-info-soft text-info",
  }[accent];
  return (
    <motion.div variants={fadeUp} className="card card-hover flex min-h-[124px] flex-col p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <span className="text-[12.5px] font-medium text-slate">{label}</span>
        <span className={cn("grid size-8 place-items-center rounded-lg", tint)}>
          <Icon className="size-4" strokeWidth={1.9} />
        </span>
      </div>
      <div className="mt-auto pt-3">
        {loading ? (
          <Skeleton className="h-8 w-16" />
        ) : unavailable ? (
          <div className="font-display text-[28px] leading-none text-mute">—</div>
        ) : (
          <div className="font-display text-[30px] leading-none font-semibold tracking-tight text-ink">
            <AnimatedNumber value={value ?? 0} />
          </div>
        )}
        <p className="mt-2 min-h-[16px] truncate text-[11.5px] text-slate" title={unavailable ?? undefined}>
          {unavailable ? <span className="text-amber">{unavailable}</span> : caption}
        </p>
      </div>
    </motion.div>
  );
}
