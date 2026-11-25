import { CheckCircle2, CircleSlash, XCircle } from "lucide-react";
import { motion } from "motion/react";
import { Link } from "react-router";
import { ToolChip } from "@/components/agent/ToolChip";
import { Badge } from "@/components/ui/Badge";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useApprovalsHistory } from "@/hooks/queries";
import { formatDateTime } from "@/lib/format";
import { fadeUp, stagger } from "@/lib/motion";
import type { ApprovalHistoryItem } from "@/lib/types";
import { ActionSummary } from "./ActionSummary";

function Outcome({ h }: { h: ApprovalHistoryItem }) {
  if (!h.approved)
    return (
      <Badge tone="neutral">
        <CircleSlash className="size-3" /> Refusé{h.reason ? " avec consigne" : ""}
      </Badge>
    );
  if (!h.outcome) return <Badge tone="neutral">Résultat non tracé</Badge>;
  if (h.outcome.executed && h.outcome.ok) {
    const ids = Object.entries(h.outcome.result ?? {}).filter(([k]) => k.endsWith("_id")).map(([, v]) => String(v));
    return (
      <Badge tone="success">
        <CheckCircle2 className="size-3" /> Exécuté · {ids[0] ?? "confirmé"}
      </Badge>
    );
  }
  return (
    <Badge tone="danger">
      <XCircle className="size-3" /> Échec : {String(h.outcome.result?.error ?? h.outcome.reason ?? "inconnu").slice(0, 60)}
    </Badge>
  );
}

/** Décisions passées et résultat réellement renvoyé par l'outil (traces). */
export function HistoryList() {
  const q = useApprovalsHistory();
  if (q.isPending) return <SkeletonRows rows={5} className="p-5" />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data.items.length) return <EmptyState title="Aucune décision enregistrée" body="Les décisions des conseillers apparaîtront ici avec le résultat réel de l'action." />;
  return (
    <motion.ul variants={stagger(0.03)} initial="hidden" animate="show" className="divide-y divide-line">
      {q.data.items.map((h) => (
        <motion.li key={`${h.thread_id}-${h.call_id}`} variants={fadeUp} className="grid gap-2 px-4 py-4 sm:grid-cols-[1fr_auto] sm:px-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <ToolChip tool={h.tool} />
              <Link to={`/emails?thread=${encodeURIComponent(h.thread_id)}`} className="truncate text-[13.5px] font-medium text-ink hover:underline">
                {h.subject || h.thread_id}
              </Link>
            </div>
            <div className="mt-2 text-slate">
              <ActionSummary tool={h.tool} args={h.args} preview={h.preview} lines={2} />
            </div>
            {h.reason && <p className="mt-2 text-[12.5px] text-[#8a6a2f]">Consigne : « {h.reason} »</p>}
          </div>
          <div className="flex flex-row items-center gap-3 sm:flex-col sm:items-end sm:gap-1.5">
            <Outcome h={h} />
            <span className="text-[11.5px] text-mute tabular">
              {formatDateTime(h.decided_at)}
              {h.decided_by && <> · par {h.decided_by}</>}
            </span>
          </div>
        </motion.li>
      ))}
    </motion.ul>
  );
}
