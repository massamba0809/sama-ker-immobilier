import { motion } from "motion/react";
import { Segmented } from "@/components/ui/Segmented";
import { useEmailCounts } from "@/hooks/queries";
import { cn } from "@/lib/cn";
import { t } from "@/lib/motion";
import type { EmailFolder } from "@/lib/types";
import { FOLDERS } from "./folders";

function useCount() {
  const counts = useEmailCounts();
  return (f: EmailFolder): string => {
    if (counts.isLoading) return "…";
    if (counts.isError || !counts.data) return "—";
    const c = counts.data.counts[f];
    return c ? String(c.threads) : "—"; // null : libellé absent dans Gmail
  };
}

/** Dossiers en colonne (grand écran). */
export function FolderList({ value, onChange }: { value: EmailFolder; onChange: (f: EmailFolder) => void }) {
  const count = useCount();
  return (
    <nav aria-label="Dossiers" className="space-y-0.5 p-2">
      <p className="label-xs px-3 pt-2 pb-2">Libellés de suivi</p>
      {FOLDERS.map((f) => {
        const active = f.value === value;
        return (
          <button
            key={f.value}
            onClick={() => onChange(f.value)}
            title={f.hint}
            aria-current={active ? "page" : undefined}
            className={cn("relative flex h-10 w-full items-center gap-2.5 rounded-lg px-3 text-left text-[13px] font-medium transition-colors", active ? "text-ink" : "text-slate hover:bg-warm hover:text-ink")}
          >
            {active && <motion.span layoutId="email-folder" transition={t.spring} className="absolute inset-0 rounded-lg bg-warm ring-1 ring-line" />}
            <f.icon className="relative size-4 shrink-0" strokeWidth={1.8} />
            <span className="relative min-w-0 flex-1 truncate">{f.label}</span>
            <span className={cn("relative text-[11.5px] tabular", f.value === "pending" && count(f.value) !== "0" && count(f.value) !== "—" ? "font-semibold text-amber" : "text-mute")}>
              {count(f.value)}
            </span>
          </button>
        );
      })}
      <p className="px-3 pt-4 text-[11.5px] leading-relaxed text-mute">Les dossiers correspondent aux libellés Gmail posés par l'agent après chaque traitement. Compteurs : nombre de fils.</p>
    </nav>
  );
}

/** Dossiers en onglets (tablette / mobile). */
export function FolderTabs({ value, onChange }: { value: EmailFolder; onChange: (f: EmailFolder) => void }) {
  const count = useCount();
  return (
    <div className="scroll-thin -mx-1 overflow-x-auto px-1 pb-1">
      <Segmented
        size="sm"
        value={value}
        onChange={onChange}
        options={FOLDERS.map((f) => ({
          value: f.value,
          title: f.hint,
          icon: <f.icon className="size-3.5" />,
          label: (
            <>
              {f.short} <span className="text-mute tabular">{count(f.value)}</span>
            </>
          ),
        }))}
      />
    </div>
  );
}
