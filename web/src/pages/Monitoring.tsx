import { Activity, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { ActiveJobs } from "@/components/monitoring/ActiveJobs";
import { MonitoringCharts } from "@/components/monitoring/MonitoringCharts";
import { MonitoringKpis } from "@/components/monitoring/MonitoringKpis";
import { RunsList } from "@/components/monitoring/RunsList";
import { aggregate, matchesFilter, type StatusFilter } from "@/components/monitoring/stats";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { Segmented } from "@/components/ui/Segmented";
import { Skeleton, SkeletonRows } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useRuns } from "@/hooks/queries";

const norm = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function Monitoring() {
  const runs = useRuns();
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [q, setQ] = useState("");
  const items = useMemo(() => runs.data?.items ?? [], [runs.data]);
  const agg = useMemo(() => aggregate(items), [items]);
  const shown = useMemo(() => {
    const n = norm(q.trim());
    return items.filter((r) => matchesFilter(r, filter) && (!n || norm(`${r.subject ?? ""} ${r.sender ?? ""} ${r.thread_id} ${r.tools_used.join(" ")}`).includes(n)));
  }, [items, filter, q]);

  return (
    <div>
      <PageHeader
        eyebrow="Observabilité"
        title="Agent Monitoring"
        subtitle="Exécutions, appels au modèle, outils et décisions, relus depuis les traces JSONL de l'agent (agent/traces/<fil>.jsonl)."
      />
      <ActiveJobs />
      {runs.isPending ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
            {Array.from({ length: 7 }, (_, i) => (
              <Skeleton key={i} className="h-[92px] rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-64 rounded-2xl" />
          <Card className="p-5">
            <SkeletonRows rows={6} />
          </Card>
        </div>
      ) : runs.isError ? (
        <Card>
          <ErrorState error={runs.error} onRetry={() => void runs.refetch()} />
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState icon={<Activity className="size-5" />} title="Aucune exécution tracée" body="Les traces apparaîtront ici dès que l'agent aura traité un email." />
        </Card>
      ) : (
        <div className="space-y-5">
          <MonitoringKpis agg={agg} />
          <MonitoringCharts agg={agg} />
          <Card>
            <div className="flex flex-col gap-3 border-b border-line px-5 py-3.5 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h3 className="text-[14px] font-semibold">Exécutions récentes</h3>
                <p className="text-[12px] text-slate">
                  {shown.length} sur {runs.data?.total ?? items.length} · durée hors attente du conseiller
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="overflow-x-auto">
                  <Segmented
                    size="sm"
                    value={filter}
                    onChange={setFilter}
                    options={[
                      { value: "all", label: "Tous" },
                      { value: "pending", label: "En attente" },
                      { value: "done", label: "Terminés" },
                      { value: "escalated", label: "Transmis" },
                      { value: "errors", label: "Erreurs" },
                    ]}
                  />
                </div>
                <label className="relative block sm:w-56">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-mute" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Objet, client, outil…" className="input h-8 pl-8 text-[13px]" aria-label="Filtrer les exécutions" />
                </label>
              </div>
            </div>
            {shown.length ? <RunsList runs={shown} /> : <EmptyState title="Aucune exécution ne correspond" body="Modifiez le filtre ou la recherche." />}
          </Card>
          <p className="text-[11.5px] text-mute">Source : traces JSONL de l'agent (agent/traces/&lt;fil&gt;.jsonl). Aucune métrique n'est estimée.</p>
        </div>
      )}
    </div>
  );
}
