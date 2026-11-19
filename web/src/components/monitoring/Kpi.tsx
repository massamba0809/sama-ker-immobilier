import { motion } from "motion/react";
import type { ReactNode } from "react";
import { fadeUp } from "@/lib/motion";

export function Kpi({ label, value, hint, icon }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode }) {
  return (
    <motion.div variants={fadeUp} className="card card-hover px-4 py-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="label-xs">{label}</span>
        {icon && <span className="text-mute">{icon}</span>}
      </div>
      <div className="mt-1.5 font-display text-[24px] leading-none font-semibold tracking-tight text-ink tabular">{value}</div>
      {hint && <p className="mt-1.5 text-[11.5px] leading-snug text-slate">{hint}</p>}
    </motion.div>
  );
}
