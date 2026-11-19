import { ArrowLeft, ChevronLeft, ChevronRight, Mail, SearchX, ShieldAlert } from "lucide-react";
import { motion } from "motion/react";
import { Link, useParams } from "react-router";
import { StageTimeline } from "@/components/agent/StageTimeline";
import { EventLog } from "@/components/monitoring/EventLog";
import { Kpi } from "@/components/monitoring/Kpi";
import { machineDuration } from "@/components/monitoring/stats";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { Skeleton, SkeletonRows } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { StatusDot } from "@/components/ui/StatusDot";
import { useRun } from "@/hooks/queries";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDuration, formatFull, formatNumber, parseAddress } from "@/lib/format";
import { RUN_STATUS } from "@/lib/labels";
import { stagger } from "@/lib/motion";

const navCls = "inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-paper px-2.5 text-[12.5px] font-medium text-ink transition-colors hover:bg-warm";

export default function RunDetail() {
  const { threadId = "", index = "0" } = useParams();
  const idx = Number(index);
  const run = useRun(threadId, idx);
  const back = (
    <Link to="/monitoring" className="mb-4 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-slate hover:text-ink">
      <ArrowLeft className="size-3.5" /> Agent Monitoring
    </Link>
  );

  if (run.isPending)
    return (
      <div>
        {back}
        <Skeleton className="h-8 w-80 max-w-full" />
        <Skeleton className="mt-2 h-4 w-60" />
        <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_340px]">
          <Card className="p-5">
            <SkeletonRows rows={8} />
          </Card>
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      </div>
    );
  if (run.isError) {
    const notFound = run.error instanceof ApiError && run.error.status === 404;
    return (
      <div>
        {back}
        <Card>
          {notFound ? (
            <EmptyState
              icon={<SearchX className="size-5" />}
              title="Exécution introuvable"
              body="Cette exécution n'existe pas dans les traces de ce fil."
              action={<Link to="/monitoring" className="text-[13px] font-medium text-navy hover:underline">Retour aux exécutions</Link>}
            />
          ) : (
            <ErrorState error={run.error} onRetry={() => void run.refetch()} />
          )}
        </Card>
      </div>
    );
  }

  const { summary: s, stages, events, runs_in_thread } = run.data;
  const st = RUN_STATUS[s.status];
  const live = s.status === "running";
  const sender = parseAddress(s.sender);
  const base = `/monitoring/${encodeURIComponent(threadId)}`;

  return (
    <div>
      {back}
      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <Badge tone={st.tone} dot={live || s.status === "pending_approval"}>
              {st.label}
            </Badge>
            {live && (
              <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-emerald">
                <StatusDot tone="running" pulse size="sm" /> En direct
              </span>
            )}
            {s.injection_detected && (
              <Badge tone="danger">
                <ShieldAlert className="size-3" /> Injection détectée
              </Badge>
            )}
            <span className="text-[12px] text-slate">
              Exécution {idx + 1} / {runs_in_thread}
            </span>
          </div>
          <h1 className="font-display text-[24px] leading-tight font-semibold tracking-[-0.01em] break-words sm:text-[28px]">{s.subject || "(sans objet)"}</h1>
          <p className="mt-1 text-[13px] text-slate">
            {sender.name}
            {sender.email && sender.email !== sender.name && ` · ${sender.email}`} · {formatFull(s.started_at)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to={`/emails?thread=${encodeURIComponent(threadId)}`} className={navCls}>
            <Mail className="size-3.5" /> Fil d'emails
          </Link>
          {idx > 0 && (
            <Link to={`${base}/${idx - 1}`} className={navCls} aria-label="Exécution précédente">
              <ChevronLeft className="size-3.5" /> Préc.
            </Link>
          )}
          {idx < runs_in_thread - 1 && (
            <Link to={`${base}/${idx + 1}`} className={navCls} aria-label="Exécution suivante">
              Suiv. <ChevronRight className="size-3.5" />
            </Link>
          )}
        </div>
      </div>

      <motion.div variants={stagger()} initial="hidden" animate="show" className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Durée machine" value={formatDuration(machineDuration(s))} hint={`total ${formatDuration(s.duration_s)}`} />
        <Kpi label="Attente conseiller" value={formatDuration(s.human_wait_s)} />
        <Kpi label="Appels LLM" value={s.llm_calls} hint={s.llm_errors ? `${s.llm_errors} erreur(s) de modèle` : undefined} />
        <Kpi
          label="Tokens"
          value={s.tokens ? formatNumber(s.tokens.input + s.tokens.output) : "—"}
          hint={s.tokens ? `${formatNumber(s.tokens.input)} entrée · ${formatNumber(s.tokens.output)} sortie` : "non présents dans la trace"}
        />
        <Kpi label="Appels d'outils" value={s.tool_calls} hint={s.mcp_tools_used.length ? `dont MCP : ${s.mcp_tools_used.join(", ")}` : undefined} />
        <Kpi label="Erreurs" value={<span className={cn(s.errors > 0 && "text-danger")}>{s.errors}</span>} hint={`${s.approvals_approved} approuvée(s) · ${s.approvals_refused} refusée(s)`} />
      </motion.div>

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_340px]">
        <Card className="order-2 overflow-hidden lg:order-1">
          <EventLog events={events} />
        </Card>
        <Card className="order-1 lg:sticky lg:top-20 lg:order-2">
          <CardHeader title="Étapes de l'exécution" subtitle={live ? "Mise à jour en direct" : "Reconstituées depuis la trace"} />
          <div className="px-5 pb-5">
            <StageTimeline stages={stages} />
          </div>
        </Card>
      </div>
      <p className="mt-4 text-[11.5px] text-mute">Source : traces JSONL de l'agent (agent/traces/{threadId}.jsonl).</p>
    </div>
  );
}
