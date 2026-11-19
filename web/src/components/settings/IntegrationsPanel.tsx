import { Bot, CalendarDays, Database, GitBranch, Mail, RefreshCw } from "lucide-react";
import { motion } from "motion/react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/States";
import { useIntegrations } from "@/hooks/queries";
import { formatRelative } from "@/lib/format";
import type { Tone } from "@/lib/labels";
import { fadeUp, stagger } from "@/lib/motion";
import type { IntegrationCheck, IntegrationStatus, Integrations } from "@/lib/types";
import { useRecheckIntegrations } from "./useRecheckIntegrations";

const STATUS: Record<IntegrationStatus, { label: string; tone: Tone }> = {
  connected: { label: "Connecté", tone: "success" },
  configured: { label: "Configuré", tone: "success" },
  simulated: { label: "Simulé", tone: "neutral" },
  error: { label: "Erreur", tone: "danger" },
};

const ROWS: Array<{ key: keyof Pick<Integrations, "llm" | "langgraph" | "catalogue" | "gmail" | "calendar">; label: string; icon: typeof Bot }> = [
  { key: "llm", label: "Modèle (LLM)", icon: Bot },
  { key: "langgraph", label: "LangGraph · checkpoints", icon: GitBranch },
  { key: "catalogue", label: "Catalogue MCP", icon: Database },
  { key: "gmail", label: "Gmail", icon: Mail },
  { key: "calendar", label: "Google Calendar", icon: CalendarDays },
];

function Row({ label, icon: Icon, c }: { label: string; icon: typeof Bot; c: IntegrationCheck }) {
  const s = STATUS[c.status];
  return (
    <motion.li variants={fadeUp} className="flex items-start gap-3 px-5 py-3.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-warm text-slate">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13.5px] font-medium text-ink">{label}</span>
          <Badge tone={s.tone} dot>
            {s.label}
          </Badge>
          {c.latency_ms != null && <span className="text-[11.5px] text-mute tabular">{c.latency_ms} ms</span>}
        </div>
        {(c.provider || c.model) && (
          <p className="mt-0.5 font-mono text-[11.5px] text-slate">
            {c.provider} · {c.model}
          </p>
        )}
        {c.detail && <p className="mt-0.5 text-[12.5px] leading-relaxed break-words text-slate">{c.detail}</p>}
      </div>
    </motion.li>
  );
}

export function IntegrationsPanel() {
  const q = useIntegrations();
  const recheck = useRecheckIntegrations();
  return (
    <Card>
      <CardHeader
        title="Intégrations"
        subtitle={q.data ? `Vérifiées par un appel en lecture · ${formatRelative(q.data.checked_at)} · mode ${q.data.tools_mode}` : "Vérification en cours…"}
        action={
          <Button size="sm" loading={recheck.isPending} onClick={() => recheck.mutate()}>
            {!recheck.isPending && <RefreshCw className="size-3.5" />} Revérifier
          </Button>
        }
      />
      {q.isError ? (
        <ErrorState compact error={q.error} onRetry={() => void q.refetch()} />
      ) : !q.data ? (
        <div className="space-y-4 px-5 pb-5">
          {ROWS.map((r) => (
            <div key={r.key} className="flex gap-3">
              <Skeleton className="size-9 rounded-lg" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-40" />
                <Skeleton className="h-3 w-3/4" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <motion.ul variants={stagger(0.05)} initial="hidden" animate="show" className="divide-y divide-line border-t border-line">
          {ROWS.map((r) => (
            <Row key={r.key} label={r.label} icon={r.icon} c={q.data[r.key]} />
          ))}
        </motion.ul>
      )}
      {recheck.isError && <p className="px-5 pb-4 text-[12.5px] text-danger">{(recheck.error as Error).message}</p>}
    </Card>
  );
}
