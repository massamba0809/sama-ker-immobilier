import { CalendarClock, Home, Mail, User } from "lucide-react";
import { formatFull, formatTime } from "@/lib/format";
import type { DraftPreview } from "@/lib/types";

const str = (v: unknown) => (v == null ? "" : String(v));

/** Résumé lisible des paramètres d'une action sensible (sans rien reformuler du contenu). */
export function ActionSummary({ tool, args, preview, lines = 3 }: { tool: string; args: Record<string, unknown> | null; preview: DraftPreview | string | null; lines?: number }) {
  const a = args ?? {};
  if (tool === "envoyer_brouillon") {
    const d = preview && typeof preview === "object" ? preview : null;
    return (
      <div className="space-y-1.5 text-[13px]">
        <div className="flex items-center gap-2 text-slate">
          <Mail className="size-3.5 shrink-0" />
          <span className="truncate">
            À <span className="font-medium text-ink">{str(d?.to) || "—"}</span>
            {d?.subject && <> · {str(d.subject)}</>}
          </span>
        </div>
        {d?.body && (
          <p className="text-ink/80 leading-relaxed whitespace-pre-line" style={{ display: "-webkit-box", WebkitLineClamp: lines, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
            {str(d.body)}
          </p>
        )}
      </div>
    );
  }
  const when = str(a.debut ?? a.nouveau_debut);
  return (
    <div className="grid gap-1.5 text-[13px] sm:grid-cols-2">
      {when && (
        <div className="flex items-center gap-2">
          <CalendarClock className="size-3.5 shrink-0 text-slate" />
          <span className="font-medium text-ink">{formatFull(when)}</span>
          <span className="text-slate">→ {formatTime(new Date(new Date(when).getTime() + 45 * 60000))}</span>
        </div>
      )}
      {a.bien_id != null && (
        <div className="flex items-center gap-2">
          <Home className="size-3.5 shrink-0 text-slate" />
          <span>
            {str(a.bien_id)}
            {a.adresse_bien != null && <span className="text-slate"> · {str(a.adresse_bien)}</span>}
          </span>
        </div>
      )}
      {(a.client_email != null || a.conseiller != null) && (
        <div className="flex items-center gap-2">
          <User className="size-3.5 shrink-0 text-slate" />
          <span className="truncate">
            {str(a.client_email)}
            {a.conseiller != null && <span className="text-slate"> · conseiller {str(a.conseiller)}</span>}
          </span>
        </div>
      )}
      {a.event_id != null && <div className="font-mono text-[11.5px] text-slate">événement {str(a.event_id)}</div>}
    </div>
  );
}
