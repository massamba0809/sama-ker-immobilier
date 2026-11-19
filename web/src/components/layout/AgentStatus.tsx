import { useApprovals, useHealth } from "@/hooks/queries";
import type { Tone } from "@/lib/labels";
import { StatusDot } from "../ui/StatusDot";

/** Statut de l'agent déduit de l'API : hors ligne / erreur de démarrage / en cours / en attente / disponible. */
export function useAgentStatus(): { tone: Tone; label: string; detail: string } {
  const health = useHealth();
  const approvals = useApprovals();
  if (health.isError) return { tone: "danger", label: "Hors ligne", detail: "API de supervision injoignable" };
  if (!health.data) return { tone: "neutral", label: "Connexion…", detail: "" };
  if (!health.data.ok) return { tone: "danger", label: "Agent arrêté", detail: health.data.startup_error ?? "" };
  if (health.data.busy) return { tone: "running", label: "En traitement", detail: "L'agent exécute une tâche" };
  const n = approvals.data?.count ?? 0;
  if (n > 0) return { tone: "warning", label: `${n} en attente`, detail: "Des actions attendent un conseiller" };
  return { tone: "success", label: "Disponible", detail: `Mode ${health.data.tools_mode}` };
}

export function AgentStatusPill() {
  const s = useAgentStatus();
  return (
    <div className="flex h-8 items-center gap-2 rounded-full border border-line bg-paper pr-3 pl-2.5 text-[12.5px] font-medium text-ink" title={s.detail}>
      <StatusDot tone={s.tone} pulse={s.tone === "running" || s.tone === "warning"} />
      <span className="hidden sm:inline text-slate">Agent</span>
      <span>{s.label}</span>
    </div>
  );
}
