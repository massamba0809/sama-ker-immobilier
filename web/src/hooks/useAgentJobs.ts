// Démarre une action de l'agent (traitement de la boîte, décision) et suit la tâche jusqu'au résultat RÉEL.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { api, ApiError } from "@/lib/api";
import { toolLabel } from "@/lib/labels";
import type { Job } from "@/lib/types";
import { AGENT_DEPENDENT_KEYS } from "./queries";
import { notify } from "./notifications";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function waitForJob(id: string, onUpdate?: (j: Job) => void): Promise<Job> {
  // Pas de délai maximal : un appel au modèle peut attendre la fin d'un quota (429).
  for (;;) {
    const j = await api.job(id);
    onUpdate?.(j);
    if (j.status === "succeeded" || j.status === "failed") return j;
    await sleep(900);
  }
}

export function useInvalidateAgent() {
  const qc = useQueryClient();
  return useCallback(() => {
    for (const k of AGENT_DEPENDENT_KEYS) void qc.invalidateQueries({ queryKey: [k] });
  }, [qc]);
}

/** Résumé honnête du résultat : ce que les outils ont confirmé, rien de plus. */
export function describeJob(j: Job): { tone: "success" | "warning" | "danger" | "info"; title: string; body: string } {
  if (j.status === "failed") return { tone: "danger", title: "Échec de l'opération", body: j.error ?? "Erreur inconnue" };
  const effects = j.results.flatMap((r) => r.effects.filter((e) => e.risk === "write"));
  const pending = j.results.flatMap((r) => r.pending);
  const statuses = j.results.map((r) => r.status);
  if (j.kind === "inbox" && j.results.length === 0)
    return { tone: "info", title: "Boîte relue", body: "Aucune nouvelle demande « à traiter »." };
  if (effects.length)
    return {
      tone: "success",
      title: "Action exécutée et confirmée",
      body: effects.map((e) => `${toolLabel(e.tool)} ✓ ${Object.entries(e.result).filter(([k]) => k.endsWith("_id")).map(([, v]) => String(v)).join(" ")}`).join(" · "),
    };
  if (pending.length)
    return { tone: "warning", title: "Nouvelle validation requise", body: pending.map((p) => toolLabel(p.tool)).join(", ") };
  if (statuses.includes("llm_error")) return { tone: "danger", title: "Modèle indisponible", body: "L'email reste à traiter." };
  if (statuses.includes("escalated")) return { tone: "info", title: "Transmis à un conseiller", body: "Aucune action envoyée au client." };
  return { tone: "info", title: "Traitement terminé", body: j.results[0]?.final_text?.slice(0, 160) || "Aucune écriture effectuée." };
}

export function useProcessInbox() {
  const invalidate = useInvalidateAgent();
  return useMutation({
    mutationFn: async () => {
      const { job } = await api.processInbox();
      invalidate();
      return waitForJob(job.id, () => invalidate());
    },
    onSuccess: (j) => {
      invalidate();
      const d = describeJob(j);
      notify({ ...d, href: "/validations" });
    },
    onError: (e) => notify({ tone: "danger", title: "Lecture de la boîte impossible", body: e instanceof ApiError ? e.message : String(e) }),
  });
}

export interface DecisionInput {
  threadId: string;
  callId: string;
  fingerprint: string;
  approved: boolean;
  reason: string;
}

export function useDecide() {
  const invalidate = useInvalidateAgent();
  return useMutation({
    mutationFn: async (d: DecisionInput) => {
      const { job } = await api.decide(d.threadId, {
        [d.callId]: { approved: d.approved, reason: d.reason, fingerprint: d.fingerprint },
      });
      invalidate();
      return waitForJob(job.id);
    },
    onSuccess: (j) => {
      invalidate();
      notify({ ...describeJob(j), href: j.thread_id ? `/emails?thread=${j.thread_id}` : undefined });
    },
    onError: (e) => {
      invalidate();
      notify({ tone: "danger", title: e instanceof ApiError && e.isConflict ? "Validation périmée" : "Décision non transmise", body: e instanceof ApiError ? e.message : String(e) });
    },
  });
}
