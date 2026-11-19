import { ArrowLeft, MailOpen } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useThread } from "@/hooks/queries";
import { RUN_STATUS } from "@/lib/labels";
import { AgentInsights } from "./AgentInsights";
import { ThreadApprovals, ThreadRuns } from "./ThreadActions";
import { ThreadMessages } from "./ThreadMessages";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h3 className="label-xs mb-3">{title}</h3>
      {children}
    </section>
  );
}

export function ThreadDetail({ threadId, onBack }: { threadId: string | null; onBack?: () => void }) {
  const q = useThread(threadId);
  if (!threadId) return <EmptyState icon={<MailOpen className="size-5" />} title="Aucun fil sélectionné" body="Choisissez un email pour voir son contenu et ce que l'agent en a fait." className="h-full" />;
  if (q.isLoading)
    return (
      <div className="space-y-3 p-5" aria-busy="true">
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    );
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const th = q.data!;
  const subject = [...th.messages].sort((a, b) => a.internal_ts - b.internal_ts)[0]?.subject || "(sans objet)";
  const st = RUN_STATUS[th.agent.status];
  return (
    <div className="p-4 sm:p-5">
      {onBack && (
        <button onClick={onBack} className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-slate hover:text-ink">
          <ArrowLeft className="size-4" /> Retour à la liste
        </button>
      )}
      <div className="flex flex-wrap items-start gap-2">
        <h2 className="min-w-0 flex-1 text-[17px] leading-snug font-semibold tracking-tight text-ink">{subject}</h2>
        <Badge tone={st.tone} dot={th.agent.status === "running" || th.agent.status === "pending_approval"}>{st.label}</Badge>
      </div>
      <p className="mt-1 font-mono text-[11px] text-mute">fil {th.thread_id} · {th.messages.length} message(s)</p>

      {th.pending.length > 0 && (
        <div className="mt-4">
          <ThreadApprovals thread={th} />
        </div>
      )}
      <Section title="Conversation Gmail">
        <ThreadMessages messages={th.messages} />
      </Section>
      <Section title="Analyse de l'agent (d'après les traces)">
        <AgentInsights insights={th.insights} />
      </Section>
      <Section title="Exécutions">
        <ThreadRuns thread={th} />
      </Section>
    </div>
  );
}
