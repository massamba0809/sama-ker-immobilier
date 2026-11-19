// Libellés lisibles des outils, statuts et événements de l'agent.
import type { RunStatus, StageStatus } from "./types";

export const TOOL_LABELS: Record<string, string> = {
  rechercher_biens: "Recherche de biens",
  detail_bien: "Détail d'un bien",
  lister_creneaux_libres: "Créneaux libres",
  creer_visite: "Programmer une visite",
  deplacer_visite: "Déplacer une visite",
  annuler_visite: "Annuler une visite",
  lire_demandes_non_traitees: "Lecture de la boîte",
  creer_brouillon: "Brouillon de réponse",
  lire_brouillon: "Lecture du brouillon",
  envoyer_brouillon: "Envoyer l'email",
  changer_libelle: "Libellé Gmail",
  transmettre_a_conseiller: "Transmettre à un conseiller",
};
export const toolLabel = (t: string) => TOOL_LABELS[t] ?? t;

export type ToolFamily = "mcp" | "calendar" | "gmail" | "local";
export const toolFamily = (t: string): ToolFamily =>
  ["rechercher_biens", "detail_bien"].includes(t)
    ? "mcp"
    : ["lister_creneaux_libres", "creer_visite", "deplacer_visite", "annuler_visite"].includes(t)
      ? "calendar"
      : ["lire_demandes_non_traitees", "creer_brouillon", "lire_brouillon", "envoyer_brouillon", "changer_libelle"].includes(t)
        ? "gmail"
        : "local";

export const FAMILY_LABEL: Record<ToolFamily, string> = {
  mcp: "MCP · Catalogue",
  calendar: "Google Calendar",
  gmail: "Gmail",
  local: "Agent",
};

/** Conséquence réelle d'une approbation, par outil d'écriture. */
export const APPROVAL_CONSEQUENCE: Record<string, string> = {
  envoyer_brouillon: "Le brouillon ci-dessous sera envoyé au client depuis Gmail. Un email envoyé ne peut pas être rappelé.",
  creer_visite: "Une visite de 45 minutes sera inscrite dans l'agenda Google du conseiller. L'outil refusera si le créneau a été pris entre-temps.",
  deplacer_visite: "La visite existante sera déplacée vers le nouveau créneau dans l'agenda du conseiller.",
  annuler_visite: "La visite sera supprimée de l'agenda Google du conseiller.",
};

export const RUN_STATUS: Record<RunStatus | "new", { label: string; tone: Tone }> = {
  done: { label: "Terminé", tone: "success" },
  pending_approval: { label: "Validation en attente", tone: "warning" },
  escalated: { label: "Transmis", tone: "info" },
  max_steps: { label: "Limite d'étapes", tone: "danger" },
  llm_error: { label: "Erreur modèle", tone: "danger" },
  skipped: { label: "Ignoré", tone: "neutral" },
  running: { label: "En cours", tone: "running" },
  unknown: { label: "Inconnu", tone: "neutral" },
  new: { label: "Non traité", tone: "neutral" },
};

export const STAGE_STATUS: Record<StageStatus, { label: string; tone: Tone }> = {
  pending: { label: "À venir", tone: "neutral" },
  running: { label: "En cours", tone: "running" },
  completed: { label: "Terminé", tone: "success" },
  failed: { label: "Échec", tone: "danger" },
  waiting: { label: "En attente de validation", tone: "warning" },
  skipped: { label: "Non requis", tone: "neutral" },
};

export type Tone = "success" | "warning" | "danger" | "info" | "neutral" | "running" | "gold";

export const EVENT_LABELS: Record<string, string> = {
  email_received: "Email reçu",
  email_skipped: "Email déjà traité",
  email_deferred: "Email mis de côté (validation en cours)",
  injection_detected: "Injection détectée",
  llm_response: "Réponse du modèle",
  llm_error: "Erreur du modèle",
  llm_failed: "Modèle indisponible",
  tool_call: "Appel d'outil",
  tool_result: "Résultat d'outil",
  tool_error: "Erreur d'outil",
  tool_rejected: "Appel refusé par la politique",
  repeat_call_blocked: "Appel répété bloqué",
  approval_requested: "Validation demandée",
  approval_decision: "Décision du conseiller",
  write_refused: "Écriture non exécutée",
  duplicate_write_skipped: "Doublon évité",
  unconfirmed_result: "Succès non confirmé",
  run_result: "Fin d'exécution",
  label_updated: "Libellé Gmail mis à jour",
  label_error: "Erreur de libellé",
  max_steps_reached: "Limite d'étapes",
};
export const eventLabel = (e: string) => EVENT_LABELS[e] ?? e;
