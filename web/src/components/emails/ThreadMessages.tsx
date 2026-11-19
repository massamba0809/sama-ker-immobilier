import { ChevronDown, PenLine } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { formatDateTime, initials, parseAddress } from "@/lib/format";
import { t } from "@/lib/motion";
import type { ThreadMessage } from "@/lib/types";

function Message({ m, defaultOpen }: { m: ThreadMessage; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const from = parseAddress(m.from);
  return (
    <div className={cn("rounded-xl border bg-paper", m.draft ? "border-dashed border-gold/50" : "border-line")}>
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-soft text-[11.5px] font-semibold text-slate">{initials(from.name)}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-[13px] font-semibold text-ink">{from.name}</span>
            {m.draft && (
              <span className="inline-flex items-center gap-1 rounded bg-gold-soft px-1.5 py-0.5 text-[10.5px] font-medium text-[#8a6a2f]">
                <PenLine className="size-3" /> Brouillon
              </span>
            )}
          </span>
          {!open && <span className="block truncate text-[12px] text-slate">{m.body.replace(/\s+/g, " ").slice(0, 140)}</span>}
          {open && from.email && <span className="block truncate text-[11.5px] text-mute">{from.email} → {parseAddress(m.to).email || m.to}</span>}
        </span>
        <span className="shrink-0 text-[11.5px] text-mute tabular">{formatDateTime(m.internal_ts)}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-mute transition-transform duration-200", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={t.base} className="overflow-hidden">
            <div className="border-t border-line/70 px-4 py-3.5 text-[13.5px] leading-relaxed break-words whitespace-pre-wrap text-ink">{m.body || "(message vide)"}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Messages Gmail du fil : le dernier est ouvert, les précédents repliés. */
export function ThreadMessages({ messages }: { messages: ThreadMessage[] }) {
  const sorted = [...messages].sort((a, b) => a.internal_ts - b.internal_ts);
  return (
    <div className="space-y-2">
      {sorted.map((m, i) => (
        <Message key={m.message_id} m={m} defaultOpen={i === sorted.length - 1} />
      ))}
    </div>
  );
}
