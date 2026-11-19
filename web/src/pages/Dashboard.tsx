import { Activity, Building2, CalendarCheck, Inbox, MailCheck, Send, ShieldAlert, Waypoints } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { ApprovalDialog } from "@/components/agent/ApprovalDialog";
import { ActivityChart } from "@/components/dashboard/ActivityChart";
import { IntegrationsPanel } from "@/components/dashboard/IntegrationsPanel";
import { PendingBanner } from "@/components/dashboard/PendingBanner";
import { RecentActivity } from "@/components/dashboard/RecentActivity";
import { StatCard } from "@/components/dashboard/StatCard";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton, SkeletonRows } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useCalendar, useDashboard, useEmailCounts, useProperties } from "@/hooks/queries";
import { useProcessInbox } from "@/hooks/useAgentJobs";
import { ApiError } from "@/lib/api";
import { formatFull } from "@/lib/format";
import { stagger } from "@/lib/motion";
import type { ApprovalItem } from "@/lib/types";

const unavailable = (e: unknown) => (e ? (e instanceof ApiError && e.isUnavailable ? "Source non connectée" : "Indisponible") : null);

function useUpcomingVisits() {
  // fenêtre stable pendant la session : maintenant → +30 jours (heure de Dakar = UTC)
  const [range] = useState(() => {
    const now = new Date();
    const end = new Date(now.getTime() + 30 * 86400_000);
    return { start: now.toISOString().slice(0, 19), end: end.toISOString().slice(0, 19), now: now.getTime() };
  });
  const q = useCalendar(range.start, range.end);
  const count = useMemo(
    () => q.data?.events.filter((e) => e.from_agent && !e.cancelled && new Date(e.start).getTime() >= range.now).length,
    [q.data, range.now],
  );
  return { ...q, count };
}

export default function Dashboard() {
  const dash = useDashboard();
  const props = useProperties();
  const counts = useEmailCounts();
  const visits = useUpcomingVisits();
  const inbox = useProcessInbox();
  const [selected, setSelected] = useState<ApprovalItem | null>(null);
  const [open, setOpen] = useState(false);
  const d = dash.data;
  const toProcess = counts.data?.counts.inbox?.threads;

  return (
    <>
      <PageHeader
        eyebrow={formatFull(new Date()).replace(/ à .*/, "")}
        title="Tableau de bord"
        subtitle="Vue d'ensemble de l'agent : ce qu'il a traité, ce qu'il attend de vous, et l'état réel des intégrations."
        actions={
          <Button variant="primary" loading={inbox.isPending} onClick={() => inbox.mutate()}>
            <Inbox className="size-4" /> Traiter la boîte
          </Button>
        }
      />

      <div className="mb-6">
        <PendingBanner
          onOpen={(it) => {
            setSelected(it);
            setOpen(true);
          }}
        />
      </div>

      <motion.div variants={stagger(0.05)} initial="hidden" animate="show" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-6">
        <StatCard icon={Building2} label="Biens au catalogue" value={props.data?.count} loading={props.isPending} unavailable={unavailable(props.error)} caption={props.data?.source === "mcp" ? "SQLite via serveur MCP" : "Catalogue simulé"} accent="gold" />
        <StatCard icon={MailCheck} label="Emails traités" value={d?.emails_received} loading={dash.isPending} unavailable={unavailable(dash.error)} caption="par l'agent (traces)" />
        <StatCard icon={Inbox} label="À traiter (Gmail)" value={toProcess} loading={counts.isPending} unavailable={unavailable(counts.error) ?? (counts.data && toProcess == null ? "Libellé absent" : null)} caption="fils avec le libellé « à traiter »" accent="info" />
        <StatCard icon={Send} label="Emails envoyés" value={d?.emails_sent} loading={dash.isPending} unavailable={unavailable(dash.error)} caption="après validation, confirmés par Gmail" accent="emerald" />
        <StatCard icon={CalendarCheck} label="Visites à venir" value={visits.count} loading={visits.isPending} unavailable={unavailable(visits.error)} caption="30 prochains jours · Google Calendar" accent="emerald" />
        <StatCard icon={ShieldAlert} label="Validations en attente" value={d?.pending_approvals} loading={dash.isPending} unavailable={unavailable(dash.error)} caption={d ? `${d.escalations} transmis à un conseiller` : undefined} accent="amber" />
      </motion.div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Activité de l'agent" subtitle="14 derniers jours — issue des traces JSONL" icon={<Activity className="size-4" />} />
            <div className="px-3 pb-4 sm:px-5">
              {dash.isPending ? <Skeleton className="h-[240px] rounded-xl" /> : dash.isError ? <ErrorState compact error={dash.error} onRetry={() => dash.refetch()} /> : <ActivityChart data={d!.activity} />}
            </div>
            {d && (
              <div className="grid grid-cols-2 border-t border-line sm:grid-cols-4">
                {[
                  ["Appels au modèle", d.llm_calls],
                  ["Appels MCP", d.mcp_calls],
                  ["Visites créées", d.visits_created],
                  ["Erreurs tracées", d.errors],
                ].map(([label, v], i) => (
                  <div key={String(label)} className={`px-5 py-3 ${i % 2 ? "border-l" : ""} ${i >= 2 ? "border-t sm:border-t-0" : ""} sm:border-l border-line first:border-l-0`}>
                    <p className="text-[11.5px] text-slate">{label}</p>
                    <p className="font-display text-[18px] font-semibold tabular">{v}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card>
            <CardHeader title="Intégrations" subtitle="Vérifiées par un appel en lecture" />
            <IntegrationsPanel />
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader
              title="Agent Activity"
              subtitle="Dernières opérations"
              icon={<Waypoints className="size-4" />}
              action={
                <Link to="/monitoring" className="text-[12px] font-medium text-slate hover:text-ink">
                  Tout voir →
                </Link>
              }
            />
            <div className="px-3 pb-3">
              {dash.isPending ? (
                <SkeletonRows rows={6} className="px-2 pb-2" />
              ) : dash.isError ? (
                <ErrorState compact error={dash.error} />
              ) : d!.recent.length ? (
                <RecentActivity items={d!.recent.slice(0, 8)} />
              ) : (
                <EmptyState title="Aucune activité" body="Lancez « Traiter la boîte » pour que l'agent lise les demandes." />
              )}
            </div>
          </Card>
        </div>
      </div>

      <ApprovalDialog item={selected} open={open} onOpenChange={setOpen} />
    </>
  );
}
