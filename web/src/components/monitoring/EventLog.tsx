import { ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { JsonView } from "@/components/agent/JsonView";
import { ToolChip } from "@/components/agent/ToolChip";
import { Segmented } from "@/components/ui/Segmented";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/format";
import { eventLabel } from "@/lib/labels";
import { t } from "@/lib/motion";
import type { TraceEvent } from "@/lib/types";
import { groupOf, summarize, type EventGroup } from "./eventSummary";

type Filter = "all" | Exclude<EventGroup, "other">;

const dot: Record<EventGroup, string> = { llm: "bg-navy", tools: "bg-gold", approvals: "bg-amber", errors: "bg-danger", other: "bg-mute" };

function Row({ e, start }: { e: TraceEvent; start: number }) {
  const [open, setOpen] = useState(false);
  const g = groupOf(e);
  const summary = summarize(e);
  return (
    <li className="border-b border-line/70 last:border-0">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-start gap-3 px-4 py-2.5 text-left transition-colors hover:bg-warm/70 sm:px-5">
        <span className={cn("mt-[7px] size-1.5 shrink-0 rounded-full", dot[g])} />
        <span className="w-[64px] shrink-0 pt-px text-[11.5px] leading-tight text-slate tabular">
          {formatTime(e.ts)}
          <span className="block text-mute">+{(e.ts - start).toFixed(1)} s</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <span className={cn("text-[13px] font-medium", g === "errors" ? "text-danger" : "text-ink")}>{eventLabel(e.event)}</span>
            {typeof e.tool === "string" && <ToolChip tool={e.tool} />}
          </span>
          {summary && <span className={cn("mt-0.5 block text-[12px] leading-relaxed break-words", g === "errors" ? "text-danger/90" : "text-slate")}>{summary}</span>}
        </span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={t.fast} className="mt-1 shrink-0 text-mute">
          <ChevronDown className="size-4" />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={t.base} className="overflow-hidden">
            <JsonView value={e} className="mx-4 mb-3 max-h-80 sm:mx-5 sm:ml-[100px]" />
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

export function EventLog({ events }: { events: TraceEvent[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const start = events[0]?.ts ?? 0;
  const counts = useMemo(() => {
    const c: Record<EventGroup, number> = { llm: 0, tools: 0, approvals: 0, errors: 0, other: 0 };
    for (const e of events) c[groupOf(e)] += 1;
    return c;
  }, [events]);
  const shown = filter === "all" ? events : events.filter((e) => groupOf(e) === filter);
  return (
    <div>
      <div className="flex flex-col gap-2 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <h3 className="text-[14px] font-semibold">Journal des événements</h3>
        <div className="overflow-x-auto">
          <Segmented
            size="sm"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: `Tous ${events.length}` },
              { value: "llm", label: `LLM ${counts.llm}` },
              { value: "tools", label: `Outils ${counts.tools}` },
              { value: "approvals", label: `Validations ${counts.approvals}` },
              { value: "errors", label: `Erreurs ${counts.errors}` },
            ]}
          />
        </div>
      </div>
      {shown.length === 0 ? (
        <p className="px-5 py-10 text-center text-[13px] text-slate">Aucun événement de ce type dans cette exécution.</p>
      ) : (
        <ul>
          {shown.map((e, i) => (
            <Row key={`${e.ts}-${e.event}-${i}`} e={e} start={start} />
          ))}
        </ul>
      )}
    </div>
  );
}
