import { Hourglass } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/format";
import { t } from "@/lib/motion";
import type { CalItem } from "./model";
import { KIND } from "./styles";

/** Pastille compacte (vue mois, agenda). */
export function EventPill({ item, onOpen, index = 0, showTime = true }: { item: CalItem; onOpen: (i: CalItem) => void; index?: number; showTime?: boolean }) {
  const k = KIND[item.kind];
  return (
    <motion.button
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ ...t.base, delay: Math.min(index * 0.03, 0.3) }}
      onClick={(e) => {
        e.stopPropagation();
        onOpen(item);
      }}
      className={cn("flex w-full min-w-0 items-center gap-1.5 rounded-md border border-l-[3px] px-1.5 py-0.5 text-left text-[11.5px] transition-shadow hover:shadow-lift", k.block)}
      title={`${item.title} — ${k.label}`}
    >
      {showTime && !item.allDay && <span className="shrink-0 tabular text-slate">{formatTime(item.start)}</span>}
      <span className="cal-title truncate font-medium text-ink">{item.title}</span>
      {item.pendingChange && <Hourglass className="ml-auto size-3 shrink-0 text-amber" aria-label="Changement en attente de validation" />}
    </motion.button>
  );
}

/** Bloc positionné dans la grille horaire. */
export function EventBlock({ item, onOpen, style, index }: { item: CalItem; onOpen: (i: CalItem) => void; style: React.CSSProperties; index: number }) {
  const k = KIND[item.kind];
  const short = item.end.getTime() - item.start.getTime() <= 50 * 60_000;
  return (
    <motion.button
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ ...t.base, delay: Math.min(index * 0.04, 0.3) }}
      onClick={() => onOpen(item)}
      style={style}
      className={cn("absolute overflow-hidden rounded-md border border-l-[3px] px-1.5 py-1 text-left transition-shadow hover:z-10 hover:shadow-lift", k.block)}
      title={`${item.title} — ${k.label}`}
    >
      <div className="flex items-start gap-1">
        <span className="cal-title min-w-0 flex-1 truncate text-[11.5px] leading-tight font-semibold text-ink">{item.title}</span>
        {item.pendingChange && <Hourglass className="size-3 shrink-0 text-amber" aria-label="Changement en attente" />}
      </div>
      <div className={cn("truncate text-[10.5px] leading-tight tabular text-slate", short && "hidden sm:block")}>
        {formatTime(item.start)}–{formatTime(item.end)} · {item.advisor}
      </div>
    </motion.button>
  );
}
