import { toolLabel } from "@/lib/labels";
import type { TraceEvent } from "@/lib/types";

export type EventGroup = "llm" | "tools" | "approvals" | "errors" | "other";
const ERRORS = new Set(["llm_error", "llm_failed", "tool_error", "tool_rejected", "unconfirmed_result", "label_error", "max_steps_reached", "repeat_call_blocked"]);

const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const short = (v: unknown, n = 140) => {
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > n ? `${s.slice(0, n)}…` : s;
};

export function groupOf(e: TraceEvent): EventGroup {
  if (ERRORS.has(e.event)) return "errors";
  if (e.event === "tool_result" && rec(e.result).ok === false) return "errors";
  if (e.event.startsWith("llm_")) return "llm";
  if (e.event.startsWith("tool_") || e.event === "duplicate_write_skipped") return "tools";
  if (e.event.startsWith("approval_") || e.event === "write_refused") return "approvals";
  return "other";
}

/** Résumé d'une ligne, construit uniquement à partir des champs de l'événement. */
export function summarize(e: TraceEvent): string {
  switch (e.event) {
    case "email_received":
      return `${String(e.sender ?? "")} — « ${String(e.subject ?? "")} »`;
    case "llm_response": {
      const calls = Array.isArray(e.tool_calls) ? e.tool_calls.map((c) => toolLabel(String(rec(c).name))) : [];
      const tk = rec(e.tokens);
      const tokens = tk.input_tokens != null ? ` · ${String(tk.input_tokens)} → ${String(tk.output_tokens)} tokens` : "";
      const body = calls.length ? `Demande : ${calls.join(", ")}` : `Texte : ${short(e.text ?? "", 160)}`;
      return `Étape ${String(e.step ?? "?")} · ${body}${tokens}`;
    }
    case "tool_call":
      return `${short(e.args ?? {}, 180)} · risque ${String(e.risk ?? "?")}`;
    case "tool_result": {
      const r = rec(e.result);
      if (r.ok === false) return `Échec : ${short(r.error ?? "erreur", 180)}`;
      const ids = Object.entries(r).filter(([k]) => k.endsWith("_id")).map(([k, v]) => `${k}=${String(v)}`);
      const count = r.count != null ? [`${String(r.count)} résultat(s)`] : [];
      return ["OK", ...count, ...ids].join(" · ");
    }
    case "approval_requested": {
      let preview = "";
      if (typeof e.preview === "string") {
        try {
          preview = String(rec(JSON.parse(e.preview)).body ?? e.preview);
        } catch {
          preview = e.preview;
        }
      }
      return `${toolLabel(String(e.tool ?? ""))} · ${short(e.args ?? {}, 100)}${preview ? ` · « ${short(preview, 100)} »` : ""}`;
    }
    case "approval_decision":
      return `${e.approved ? "Approuvé" : "Refusé"} · ${toolLabel(String(e.tool ?? ""))}${e.reason ? ` · consigne : « ${String(e.reason)} »` : ""}`;
    case "run_result":
      return `Statut ${String(e.status)} · ${String(e.n_effects ?? 0)} effet(s)`;
    case "label_updated":
    case "label_error":
      return `${String(e.statut ?? "")}${e.error ? ` · ${String(e.error)}` : ""}`;
    case "injection_detected":
      return Array.isArray(e.patterns) ? e.patterns.join(", ") : "";
    default: {
      const rest = Object.fromEntries(Object.entries(e).filter(([k]) => !["ts", "thread_id", "event", "tool"].includes(k)));
      return Object.keys(rest).length ? short(rest, 180) : "";
    }
  }
}
