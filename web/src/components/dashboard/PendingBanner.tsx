import { ArrowRight, ShieldAlert, ShieldCheck } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Link } from "react-router";
import { ToolChip } from "@/components/agent/ToolChip";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useApprovals } from "@/hooks/queries";
import { formatRelative, parseAddress } from "@/lib/format";
import { t } from "@/lib/motion";
import type { ApprovalItem } from "@/lib/types";

/** Section « Pending Approvals » : volontairement très visible quand elle n'est pas vide. */
export function PendingBanner({ onOpen }: { onOpen: (it: ApprovalItem) => void }) {
  const q = useApprovals();
  if (q.isPending) return <Skeleton className="h-24 rounded-2xl" />;
  const items = q.data?.items ?? [];
  return (
    <AnimatePresence mode="wait" initial={false}>
      {items.length === 0 ? (
        <motion.div key="none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={t.base} className="card flex items-center gap-3 px-5 py-4">
          <span className="grid size-9 place-items-center rounded-xl bg-emerald-soft text-emerald">
            <ShieldCheck className="size-[18px]" />
          </span>
          <div className="min-w-0">
            <p className="text-[13.5px] font-semibold">Aucune validation en attente</p>
            <p className="text-[12.5px] text-slate">{q.isError ? "État des validations indisponible." : "L'agent n'attend aucune décision de votre part."}</p>
          </div>
        </motion.div>
      ) : (
        <motion.section
          key="some"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={t.base}
          className="overflow-hidden rounded-2xl border border-amber/30 bg-gradient-to-br from-amber-soft to-paper shadow-card"
        >
          <div className="flex flex-wrap items-center gap-3 px-5 pt-4">
            <span className="grid size-9 place-items-center rounded-xl bg-amber text-white" style={{ "--ring-rgb": "201 122 30" } as React.CSSProperties}>
              <ShieldAlert className="size-[18px]" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold text-ink">
                {items.length} action{items.length > 1 ? "s" : ""} en attente de votre validation
              </p>
              <p className="text-[12.5px] text-slate">L'exécution de l'agent est suspendue sur ces fils jusqu'à votre décision.</p>
            </div>
            <Link to="/validations">
              <Button size="sm" variant="primary">
                Centre de validation <ArrowRight className="size-3.5" />
              </Button>
            </Link>
          </div>
          <ul className="mt-3 divide-y divide-amber/15 border-t border-amber/15">
            {items.slice(0, 3).map((it) => (
              <li key={it.call_id}>
                <button onClick={() => onOpen(it)} className="flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-paper/60">
                  <ToolChip tool={it.tool} />
                  <span className="min-w-0 flex-1 truncate text-[13px]">
                    <span className="font-medium">{it.subject || "(sans objet)"}</span>
                    <span className="text-slate"> · {parseAddress(it.sender).name}</span>
                  </span>
                  {it.created_at && <span className="hidden text-[11.5px] text-slate sm:inline">{formatRelative(it.created_at)}</span>}
                  <span className="text-[12.5px] font-medium text-navy">Examiner</span>
                </button>
              </li>
            ))}
          </ul>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
