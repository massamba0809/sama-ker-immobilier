import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { EventBlock, EventPill } from "./EventChips";
import { type CalItem, itemsOnDay, sameDay } from "./model";

const START_H = 8;
const END_H = 19;
const HOUR_PX = 56;
const OPEN_H = 9;
const CLOSE_H = 18;

/** Place les événements qui se chevauchent sur des colonnes côte à côte. */
function layout(items: CalItem[]): Array<{ item: CalItem; lane: number; lanes: number }> {
  const sorted = [...items].sort((a, b) => a.start.getTime() - b.start.getTime());
  const out: Array<{ item: CalItem; lane: number; lanes: number }> = [];
  let cluster: Array<{ item: CalItem; lane: number; lanes: number }> = [];
  let clusterEnd = -Infinity;
  const flush = () => {
    const n = Math.max(1, ...cluster.map((c) => c.lane + 1));
    cluster.forEach((c) => (c.lanes = n));
    out.push(...cluster);
    cluster = [];
  };
  for (const item of sorted) {
    if (item.start.getTime() >= clusterEnd) {
      flush();
      clusterEnd = -Infinity;
    }
    const used = new Set(cluster.filter((c) => c.item.end.getTime() > item.start.getTime()).map((c) => c.lane));
    let lane = 0;
    while (used.has(lane)) lane++;
    cluster.push({ item, lane, lanes: 1 });
    clusterEnd = Math.max(clusterEnd, item.end.getTime());
  }
  flush();
  return out;
}

const hoursOf = (d: Date) => d.getUTCHours() + d.getUTCMinutes() / 60;

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

export function TimeGrid({ days, items, onOpen }: { days: Date[]; items: CalItem[]; onOpen: (i: CalItem) => void }) {
  const now = useNow();
  const hours = Array.from({ length: END_H - START_H }, (_, i) => START_H + i);
  const height = (END_H - START_H) * HOUR_PX;
  const cols = `52px repeat(${days.length}, minmax(0, 1fr))`;
  const hasAllDay = days.some((d) => itemsOnDay(items, d).some((i) => i.allDay));

  return (
    <div className="overflow-x-auto scroll-thin">
      <div className={cn(days.length > 1 && "min-w-[720px]")}>
        <div className="sticky top-0 z-[2] grid border-b border-line bg-paper" style={{ gridTemplateColumns: cols }}>
          <div />
          {days.map((d) => {
            const today = sameDay(d, now);
            return (
              <div key={d.toISOString()} className="border-l border-line px-2 py-2.5 text-center">
                <div className={cn("text-[12px] font-medium capitalize", today ? "text-ink" : "text-slate")}>
                  {today ? <span className="rounded-full bg-navy px-2 py-0.5 text-white">{formatDate(d)}</span> : formatDate(d)}
                </div>
              </div>
            );
          })}
        </div>
        {hasAllDay && (
          <div className="grid border-b border-line bg-warm/40" style={{ gridTemplateColumns: cols }}>
            <div className="px-1 py-1.5 text-right text-[10px] text-mute">jour</div>
            {days.map((d) => (
              <div key={d.toISOString()} className="space-y-0.5 border-l border-line p-1">
                {itemsOnDay(items, d).filter((i) => i.allDay).map((i, n) => <EventPill key={i.id} item={i} onOpen={onOpen} index={n} showTime={false} />)}
              </div>
            ))}
          </div>
        )}
        <div className="grid" style={{ gridTemplateColumns: cols }}>
          <div className="relative" style={{ height }}>
            {hours.map((h) => (
              <span key={h} className="absolute right-2 -translate-y-1/2 text-[10.5px] tabular text-mute" style={{ top: (h - START_H) * HOUR_PX }}>
                {h > START_H && `${String(h).padStart(2, "0")}:00`}
              </span>
            ))}
          </div>
          {days.map((d) => {
            const dayItems = itemsOnDay(items, d).filter((i) => !i.allDay);
            const nowH = hoursOf(now);
            const showNow = sameDay(d, now) && nowH >= START_H && nowH <= END_H;
            return (
              <div key={d.toISOString()} className="relative border-l border-line" style={{ height }}>
                {/* heures hors ouverture (agence : 9 h – 18 h) */}
                <div className="absolute inset-x-0 top-0 bg-soft/40" style={{ height: (OPEN_H - START_H) * HOUR_PX }} />
                <div className="absolute inset-x-0 bottom-0 bg-soft/40" style={{ height: (END_H - CLOSE_H) * HOUR_PX }} />
                {d.getUTCDay() === 0 && <div className="absolute inset-0 bg-soft/40" title="Pas de visite le dimanche" />}
                {hours.map((h) => (
                  <div key={h} className="absolute inset-x-0 border-t border-line/70" style={{ top: (h - START_H) * HOUR_PX }} />
                ))}
                {layout(dayItems).map(({ item, lane, lanes }, n) => {
                  const s = Math.max(hoursOf(item.start), START_H);
                  const e = Math.min(sameDay(item.end, d) ? hoursOf(item.end) || 24 : 24, END_H);
                  if (e <= START_H || s >= END_H) return null;
                  return (
                    <EventBlock
                      key={item.id}
                      item={item}
                      onOpen={onOpen}
                      index={n}
                      style={{
                        top: (s - START_H) * HOUR_PX + 1,
                        height: Math.max((e - s) * HOUR_PX - 2, 22),
                        left: `calc(${(lane / lanes) * 100}% + 2px)`,
                        width: `calc(${100 / lanes}% - 4px)`,
                      }}
                    />
                  );
                })}
                {showNow && (
                  <div className="pointer-events-none absolute inset-x-0 z-[3] flex items-center" style={{ top: (nowH - START_H) * HOUR_PX }} aria-label="Maintenant">
                    <span className="-ml-1 size-2 rounded-full bg-danger" />
                    <span className="h-px flex-1 bg-danger" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
