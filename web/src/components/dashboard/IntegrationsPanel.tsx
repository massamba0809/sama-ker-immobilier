import { Bot, CalendarDays, Database, GitBranch, Mail } from "lucide-react";
import { Link } from "react-router";
import { Badge } from "@/components/ui/Badge";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/States";
import { useIntegrations } from "@/hooks/queries";
import type { Tone } from "@/lib/labels";
import type { IntegrationCheck, IntegrationStatus } from "@/lib/types";

const STATUS: Record<IntegrationStatus, { label: string; tone: Tone }> = {
  connected: { label: "Connecté", tone: "success" },
  configured: { label: "Configuré", tone: "success" },
  simulated: { label: "Simulé", tone: "warning" },
  error: { label: "Erreur", tone: "danger" },
};

const ROWS = [
  { key: "llm", label: "Modèle (LLM)", icon: Bot },
  { key: "langgraph", label: "LangGraph · checkpoints", icon: GitBranch },
  { key: "catalogue", label: "Catalogue MCP", icon: Database },
  { key: "gmail", label: "Gmail", icon: Mail },
  { key: "calendar", label: "Google Calendar", icon: CalendarDays },
] as const;

export function IntegrationsPanel() {
  const q = useIntegrations();
  if (q.isPending) return <SkeletonRows rows={5} className="px-5 pb-5" />;
  if (q.isError) return <ErrorState compact error={q.error} onRetry={() => q.refetch()} />;
  return (
    <ul className="divide-y divide-line px-5 pb-2">
      {ROWS.map((r) => {
        const c: IntegrationCheck = q.data[r.key];
        const s = STATUS[c.status];
        return (
          <li key={r.key} className="flex items-center gap-3 py-2.5">
            <r.icon className="size-4 shrink-0 text-slate" />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium text-ink">
                {r.label}
                {c.model && <span className="ml-1.5 font-mono text-[11px] font-normal text-slate">{c.model}</span>}
              </p>
              {c.detail && <p className="truncate text-[11.5px] text-slate" title={c.detail}>{c.detail}</p>}
            </div>
            <Badge tone={s.tone} dot>
              {s.label}
            </Badge>
          </li>
        );
      })}
      <li className="py-2.5 text-right">
        <Link to="/parametres" className="text-[12px] font-medium text-slate hover:text-ink">
          Détails →
        </Link>
      </li>
    </ul>
  );
}
