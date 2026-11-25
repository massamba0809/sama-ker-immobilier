import { Inbox, ShieldCheck } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { useState } from "react";
import { ApprovalDialog } from "@/components/agent/ApprovalDialog";
import { ApprovalCard } from "@/components/approvals/ApprovalCard";
import { HistoryList } from "@/components/approvals/HistoryList";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { Segmented } from "@/components/ui/Segmented";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useApprovals, useMe } from "@/hooks/queries";
import { useProcessInbox } from "@/hooks/useAgentJobs";
import type { ApprovalItem } from "@/lib/types";

export default function Approvals() {
  const q = useApprovals();
  const inbox = useProcessInbox();
  const [tab, setTab] = useState<"pending" | "history">("pending");
  const [open, setOpen] = useState<{ item: ApprovalItem; mode: "review" | "refuse" } | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const me = useMe();
  const advisor = me.data?.advisor ?? null;
  const [scope, setScope] = useState<"mine" | "all">("mine");
  // « Mes validations » : celles qui me sont attribuées et la file commune (ce que je peux décider)
  const items = (q.data?.items ?? []).filter((it) => !advisor || scope === "all" || it.can_decide !== false);
  const count = q.data?.count ?? 0;

  return (
    <>
      <PageHeader
        eyebrow="Human-in-the-loop"
        title="Centre de validation"
        subtitle="Chaque envoi d'email et chaque écriture dans un agenda est suspendu dans un checkpoint LangGraph jusqu'à votre décision. L'approbation reprend l'exécution exactement où elle s'était arrêtée."
        actions={
          <Button variant="primary" loading={inbox.isPending} onClick={() => inbox.mutate()}>
            <Inbox className="size-4" /> Traiter la boîte
          </Button>
        }
      />

      <div className="mb-4 flex items-center justify-between gap-3">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "pending", label: <>En attente{count > 0 && <span className="ml-1 rounded-full bg-amber px-1.5 text-[11px] text-white tabular">{count}</span>}</> },
            { value: "history", label: "Historique" },
          ]}
        />
        {advisor && tab === "pending" && (
          <Segmented
            value={scope}
            onChange={setScope}
            options={[
              { value: "mine", label: "Mes validations" },
              { value: "all", label: "Toutes" },
            ]}
          />
        )}
      </div>

      {tab === "pending" ? (
        q.isPending ? (
          <div className="grid gap-4 xl:grid-cols-2">
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-56 rounded-2xl" />
            ))}
          </div>
        ) : q.isError ? (
          <Card>
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          </Card>
        ) : items.length === 0 ? (
          <Card>
            <EmptyState
              icon={<ShieldCheck className="size-5" />}
              title={count > 0 ? "Rien à valider pour vous" : "Aucune action en attente"}
              body={
                count > 0
                  ? `${count} action(s) attendent un autre conseiller : voir « Toutes ».`
                  : "Quand l'agent voudra envoyer un email ou modifier un agenda, la demande apparaîtra ici avec ses paramètres exacts."
              }
            />
          </Card>
        ) : (
          <div className="grid items-start gap-4 xl:grid-cols-2">
            <AnimatePresence mode="popLayout">
              {items.map((it) => (
                <ApprovalCard
                  key={`${it.thread_id}-${it.call_id}`}
                  item={it}
                  onOpen={(mode) => {
                    setOpen({ item: it, mode });
                    setDialogOpen(true);
                  }}
                />
              ))}
            </AnimatePresence>
          </div>
        )
      ) : (
        <Card>
          <HistoryList />
        </Card>
      )}

      <ApprovalDialog item={open?.item ?? null} initialMode={open?.mode} open={dialogOpen} onOpenChange={setDialogOpen} />
    </>
  );
}
