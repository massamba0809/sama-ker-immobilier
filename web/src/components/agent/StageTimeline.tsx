import { Bot, CalendarSearch, Check, CircleDashed, Flag, Hourglass, Mail, PenLine, Play, Search, ShieldCheck, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/format";
import { STAGE_STATUS } from "@/lib/labels";
import { t } from "@/lib/motion";
import type { Stage, StageKey, StageStatus } from "@/lib/types";

const ICONS: Record<StageKey, typeof Mail> = {
  received: Mail,
  analysis: Bot,
  catalogue: Search,
  calendar: CalendarSearch,
  response: PenLine,
  approval: ShieldCheck,
  execution: Play,
  done: Flag,
};

const nodeClass: Record<StageStatus, string> = {
  completed: "bg-emerald text-white border-emerald",
  running: "bg-paper text-emerald border-emerald",
  waiting: "bg-amber-soft text-amber border-amber",
  failed: "bg-danger text-white border-danger",
  pending: "bg-paper text-mute border-line border-dashed",
  skipped: "bg-warm text-mute border-line",
};

function NodeIcon({ stage }: { stage: Stage }) {
  const Icon = ICONS[stage.key];
  if (stage.status === "completed") return <Check className="size-3.5" strokeWidth={2.6} />;
  if (stage.status === "failed") return <X className="size-3.5" strokeWidth={2.6} />;
  if (stage.status === "waiting") return <Hourglass className="size-3.5" />;
  if (stage.status === "skipped") return <CircleDashed className="size-3.5" />;
  return <Icon className="size-3.5" />;
}

/** Timeline des 8 étapes. Chaque état vient de la trace réelle (api/traces.py). */
export function StageTimeline({ stages, className }: { stages: Stage[]; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <ol className={cn("relative", className)}>
      {stages.map((s, i) => {
        const next = stages[i + 1];
        const filled = s.status === "completed" && next && next.status !== "pending" && next.status !== "skipped";
        return (
          <motion.li
            key={s.key}
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ ...t.base, delay: reduce ? 0 : i * 0.045 }}
            className="relative flex gap-3.5 pb-5 last:pb-0"
          >
            {next && (
              <span className="absolute top-8 bottom-0 left-[13px] w-px bg-line" aria-hidden>
                <motion.span
                  className="absolute inset-x-0 top-0 block origin-top bg-emerald"
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: filled ? 1 : 0 }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1], delay: reduce ? 0 : i * 0.06 }}
                  style={{ height: "100%" }}
                />
              </span>
            )}
            <span
              className={cn("relative z-[1] mt-0.5 grid size-[27px] shrink-0 place-items-center rounded-full border-[1.5px] transition-colors duration-300", nodeClass[s.status])}
              style={s.status === "running" || s.status === "waiting" ? ({ "--ring-rgb": s.status === "waiting" ? "201 122 30" : "21 155 114" } as React.CSSProperties) : undefined}
            >
              {(s.status === "running" || s.status === "waiting") && <span className="absolute inset-0 animate-pulse-ring rounded-full" aria-hidden />}
              <NodeIcon stage={s} />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className={cn("text-[13.5px] font-medium", s.status === "pending" || s.status === "skipped" ? "text-slate" : "text-ink")}>{s.label}</span>
                <span className={cn("text-[11.5px]", s.status === "waiting" ? "text-amber font-medium" : s.status === "failed" ? "text-danger font-medium" : s.status === "running" ? "text-emerald font-medium" : "text-mute")}>
                  {STAGE_STATUS[s.status].label}
                </span>
                {s.started_at && <span className="ml-auto text-[11.5px] text-mute tabular">{formatTime(s.started_at)}</span>}
              </div>
              {s.detail && <p className="mt-0.5 text-[12.5px] leading-relaxed text-slate break-words">{s.detail}</p>}
            </div>
          </motion.li>
        );
      })}
    </ol>
  );
}

/** Version compacte (une ligne de pastilles) pour les listes. */
export function StageStrip({ stages }: { stages: Stage[] }) {
  return (
    <div className="flex items-center gap-1" aria-label="Étapes">
      {stages.map((s) => (
        <span
          key={s.key}
          title={`${s.label} — ${STAGE_STATUS[s.status].label}`}
          className={cn(
            "h-1.5 flex-1 rounded-full transition-colors duration-300",
            s.status === "completed" ? "bg-emerald" : s.status === "running" ? "bg-emerald/50 animate-pulse" : s.status === "waiting" ? "bg-amber" : s.status === "failed" ? "bg-danger" : "bg-soft",
          )}
        />
      ))}
    </div>
  );
}
