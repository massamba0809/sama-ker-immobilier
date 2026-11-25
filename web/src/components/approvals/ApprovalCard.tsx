import { Check, Clock, Eye, Lock, Users, UserRound, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { ToolChip } from "@/components/agent/ToolChip";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useDecide } from "@/hooks/useAgentJobs";
import { cn } from "@/lib/cn";
import { formatRelative, parseAddress } from "@/lib/format";
import { t } from "@/lib/motion";
import type { ApprovalItem } from "@/lib/types";
import { ActionSummary } from "./ActionSummary";

/**
 * Carte d'une action en attente. « Approuver » demande une confirmation en deux temps (visites),
 * ou ouvre le texte complet (emails) ;
 * « Refuser » et « Examiner » ouvrent la fenêtre de détail.
 */
export function ApprovalCard({ item, onOpen }: { item: ApprovalItem; onOpen: (mode: "review" | "refuse") => void }) {
  const decide = useDecide();
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (!confirm) return;
    const id = window.setTimeout(() => setConfirm(false), 4000);
    return () => window.clearTimeout(id);
  }, [confirm]);
  const sender = parseAddress(item.sender);
  const locked = item.can_decide === false;
  const busy = decide.isPending || item.processing || locked;

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 40, transition: t.base }}
      transition={t.base}
      className={cn("card relative overflow-hidden", busy && "opacity-90")}
    >
      <span className="absolute inset-y-0 left-0 w-[3px] bg-amber" aria-hidden />
      <div className="p-4 pl-5 sm:p-5 sm:pl-6">
        <div className="flex flex-wrap items-center gap-2">
          <ToolChip tool={item.tool} />
          <Badge tone={decide.isPending ? "running" : "warning"} dot>
            {decide.isPending ? "Exécution en cours…" : "En attente"}
          </Badge>
          {item.assigned_to !== undefined && (
            <Badge tone={item.assigned_to ? "gold" : "neutral"}>
              {item.assigned_to ? <UserRound className="size-3" /> : <Users className="size-3" />}
              {item.assigned_to ?? "File commune"}
            </Badge>
          )}
          {item.created_at && (
            <span className="ml-auto inline-flex items-center gap-1 text-[12px] text-slate">
              <Clock className="size-3" /> {formatRelative(item.created_at)}
            </span>
          )}
        </div>
        <h3 className="mt-2.5 text-[14.5px] font-semibold text-ink">{item.subject || "(sans objet)"}</h3>
        <p className="text-[12.5px] text-slate">
          {sender.name}
          {sender.email && sender.email !== sender.name && <> · {sender.email}</>}
        </p>
        <div className="mt-3 rounded-lg bg-warm/70 px-3 py-2.5">
          <ActionSummary tool={item.tool} args={item.args} preview={item.preview} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[10.5px] text-mute">
          <span title="Identifiant du fil (thread_id / checkpoint LangGraph)">fil {item.thread_id}</span>
          <span title="Identifiant de l'action (call_id)">action {item.call_id.slice(0, 22)}</span>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button size="sm" variant="ghost" onClick={() => onOpen("review")}>
            <Eye className="size-3.5" /> Examiner
          </Button>
          {locked && (
            <span className="inline-flex items-center gap-1 text-[12px] text-slate">
              <Lock className="size-3" /> {item.assigned_to ? `Réservé à ${item.assigned_to}` : "Connexion conseiller requise"}
            </span>
          )}
          <div className="ml-auto flex gap-2">
            <Button size="sm" variant="danger" disabled={busy} onClick={() => onOpen("refuse")}>
              <X className="size-3.5" /> Refuser
            </Button>
            <Button
              size="sm"
              variant={confirm ? "primary" : "success"}
              loading={decide.isPending}
              disabled={busy}
              onClick={() =>
                // un email s'approuve après lecture de son texte complet : on ouvre la fenêtre de détail
                item.tool === "envoyer_brouillon"
                  ? onOpen("review")
                  : confirm
                  ? decide.mutate({ threadId: item.thread_id, callId: item.call_id, fingerprint: item.fingerprint, approved: true, reason: "" })
                  : setConfirm(true)
              }
              className="min-w-[118px] justify-center"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={confirm ? "c" : "a"} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={t.fast} className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5" /> {confirm ? "Confirmer" : "Approuver"}
                </motion.span>
              </AnimatePresence>
            </Button>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
