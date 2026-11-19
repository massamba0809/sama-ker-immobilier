import { Hourglass, MapPin, UserRound } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/lib/cn";
import { formatDate, formatTime } from "@/lib/format";
import { t } from "@/lib/motion";
import { type CalItem, itemsOnDay, sameDay } from "./model";
import { KIND } from "./styles";

/** Liste groupée par jour (petits écrans). */
export function AgendaList({ days, items, onOpen }: { days: Date[]; items: CalItem[]; onOpen: (i: CalItem) => void }) {
  const now = new Date();
  const groups = days.map((d) => ({ d, list: itemsOnDay(items, d) })).filter((g) => g.list.length);
  return (
    <div className="divide-y divide-line">
      {groups.map(({ d, list }) => (
        <section key={d.toISOString()} className="px-4 py-3">
          <h3 className={cn("mb-2 text-[12.5px] font-semibold capitalize", sameDay(d, now) ? "text-navy" : "text-slate")}>
            {sameDay(d, now) ? "Aujourd'hui · " : ""}
            {formatDate(d)}
          </h3>
          <ul className="space-y-2">
            {list.map((it, n) => {
              const k = KIND[it.kind];
              return (
                <motion.li key={it.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ ...t.base, delay: Math.min(n * 0.04, 0.3) }}>
                  <button onClick={() => onOpen(it)} className={cn("flex w-full gap-3 rounded-lg border border-l-[3px] p-2.5 text-left", k.block)}>
                    <div className="w-12 shrink-0 text-[12px] tabular text-slate">
                      {it.allDay ? "Journée" : (
                        <>
                          <div className="font-medium text-ink">{formatTime(it.start)}</div>
                          <div>{formatTime(it.end)}</div>
                        </>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="cal-title truncate text-[13px] font-semibold text-ink">{it.title}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-[12px] text-slate"><UserRound className="size-3" /> {it.advisor}</p>
                      {it.location && <p className="flex items-center gap-1 truncate text-[12px] text-slate"><MapPin className="size-3 shrink-0" /> {it.location}</p>}
                      <p className={cn("mt-1 flex items-center gap-1 text-[11.5px] font-medium", k.text)}>
                        {k.label}
                        {it.pendingChange && <span className="inline-flex items-center gap-1 text-amber"><Hourglass className="size-3" /> changement à valider</span>}
                      </p>
                    </div>
                  </button>
                </motion.li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
