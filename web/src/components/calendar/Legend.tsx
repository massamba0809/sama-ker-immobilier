import { cn } from "@/lib/cn";
import type { CalKind } from "./model";
import { advisorTint, KIND, KIND_ORDER } from "./styles";

export function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-slate">
      {KIND_ORDER.map((k: CalKind) => (
        <span key={k} className="inline-flex items-center gap-1.5">
          <span className={cn("size-2 rounded-full", KIND[k].dot, k === "pending" && "ring-1 ring-amber ring-offset-1 ring-offset-warm")} />
          {KIND[k].label}
        </span>
      ))}
    </div>
  );
}

export function AdvisorFilter({ advisors, hidden, onToggle }: { advisors: string[]; hidden: Set<string>; onToggle: (a: string) => void }) {
  if (!advisors.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrer par conseiller">
      {advisors.map((a) => {
        const tint = advisorTint(advisors, a);
        const off = hidden.has(a);
        return (
          <button
            key={a}
            onClick={() => onToggle(a)}
            aria-pressed={!off}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium ring-1 ring-inset transition-all duration-150",
              off ? "bg-paper text-mute ring-line line-through" : tint.chip,
            )}
          >
            <span className={cn("size-1.5 rounded-full", off ? "bg-mute" : tint.dot)} />
            {a}
          </button>
        );
      })}
    </div>
  );
}
