import { cn } from "@/lib/cn";
import { EventPill } from "./EventChips";
import { type CalItem, itemsOnDay, sameDay } from "./model";

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export function MonthGrid({ days, month, items, onOpen, onPickDay }: { days: Date[]; month: number; items: CalItem[]; onOpen: (i: CalItem) => void; onPickDay: (d: Date) => void }) {
  const now = new Date();
  return (
    <div>
      <div className="grid grid-cols-7 border-b border-line">
        {WEEKDAYS.map((w) => (
          <div key={w} className="px-2 py-2 text-center text-[11.5px] font-medium text-slate">{w}</div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d, i) => {
          const list = itemsOnDay(items, d);
          const out = d.getUTCMonth() !== month;
          const today = sameDay(d, now);
          return (
            <div
              key={d.toISOString()}
              onClick={() => onPickDay(d)}
              className={cn("min-h-[104px] cursor-pointer border-b border-line p-1.5 transition-colors hover:bg-warm/70", i % 7 !== 0 && "border-l", out && "bg-warm/50")}
            >
              <div className="mb-1 flex justify-end">
                <span className={cn("grid size-6 place-items-center rounded-full text-[12px] tabular", today ? "bg-navy font-semibold text-white" : out ? "text-mute" : "text-ink")}>
                  {d.getUTCDate()}
                </span>
              </div>
              <div className="space-y-0.5">
                {list.slice(0, 3).map((it, n) => (
                  <EventPill key={it.id} item={it} onOpen={onOpen} index={n} />
                ))}
                {list.length > 3 && <p className="px-1 text-[11px] font-medium text-slate">+{list.length - 3} autre{list.length - 3 > 1 ? "s" : ""}</p>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
