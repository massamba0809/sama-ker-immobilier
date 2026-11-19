import { Bot, Building2, CalendarSearch, Forward, PenLine } from "lucide-react";
import { Link } from "react-router";
import { KeyValues } from "@/components/agent/JsonView";
import { Badge } from "@/components/ui/Badge";
import { formatFcfa } from "@/lib/format";
import type { ThreadInsights } from "@/lib/types";

function Block({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-ink">
        <span className="text-slate">{icon}</span>
        {title}
      </p>
      {children}
    </div>
  );
}

/** Uniquement ce que les traces contiennent : aucun résumé ni intention inventés. */
export function AgentInsights({ insights }: { insights: ThreadInsights }) {
  const { criteria, matched_properties, draft, escalation, agent_text, free_slots_found } = insights;
  const empty = !criteria && !matched_properties.length && !draft && !escalation && !agent_text && free_slots_found == null;
  if (empty) return <p className="text-[13px] text-slate">L'agent n'a pas encore traité ce fil : aucune trace d'analyse disponible.</p>;
  return (
    <div className="space-y-5">
      {escalation && (
        <Block icon={<Forward className="size-3.5" />} title="Transmis à un conseiller">
          <p className="rounded-lg border border-info/20 bg-info-soft px-3 py-2 text-[13px] text-info">{escalation.motif || "Motif non précisé"}</p>
        </Block>
      )}
      {criteria && (
        <Block icon={<Bot className="size-3.5" />} title="Critères extraits par l'agent (arguments de recherche)">
          <KeyValues data={criteria} />
        </Block>
      )}
      {(matched_properties.length > 0 || criteria) && (
        <Block icon={<Building2 className="size-3.5" />} title={`Biens trouvés dans le catalogue (${matched_properties.length})`}>
          {matched_properties.length === 0 ? (
            <p className="text-[12.5px] text-slate">Aucun bien ne correspondait à la recherche.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {matched_properties.map((b) => (
                <Link key={b.id} to={`/biens/${b.id}`} className="card card-hover block px-3 py-2.5">
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11.5px] text-slate">{b.id}</span>
                    <Badge tone={b.disponible ? "success" : "neutral"}>{b.disponible ? "Disponible" : "Indisponible"}</Badge>
                  </span>
                  <span className="mt-1 block text-[13px] font-medium text-ink">
                    {b.type} · {b.pieces} p. — {b.quartier}
                  </span>
                  <span className="block text-[12.5px] text-slate tabular">{formatFcfa(b.loyer)} / mois</span>
                </Link>
              ))}
            </div>
          )}
        </Block>
      )}
      {free_slots_found != null && (
        <Block icon={<CalendarSearch className="size-3.5" />} title="Agendas consultés">
          <p className="text-[13px] text-slate">{free_slots_found} créneau(x) libre(s) renvoyé(s) par Google Calendar lors de la dernière consultation.</p>
        </Block>
      )}
      {draft && (
        <Block icon={<PenLine className="size-3.5" />} title="Dernier brouillon proposé">
          <div className="overflow-hidden rounded-xl border border-line">
            <div className="space-y-0.5 border-b border-line bg-warm px-3 py-2 text-[12px]">
              <p><span className="text-slate">À </span><span className="font-medium break-all">{draft.to ?? "—"}</span></p>
              <p><span className="text-slate">Objet </span><span className="font-medium">{draft.subject ?? "—"}</span></p>
            </div>
            <p className="scroll-thin max-h-60 overflow-y-auto px-3 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap">{draft.body ?? ""}</p>
          </div>
        </Block>
      )}
      {agent_text && (
        <Block icon={<Bot className="size-3.5" />} title="Dernier message du modèle (interne)">
          <p className="rounded-lg bg-warm px-3 py-2 text-[13px] leading-relaxed whitespace-pre-wrap text-ink/85">{agent_text}</p>
        </Block>
      )}
    </div>
  );
}
