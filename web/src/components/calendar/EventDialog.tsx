import { Building2, CalendarClock, ExternalLink, Hourglass, MapPin, ShieldCheck, UserRound, Mail } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Badge } from "@/components/ui/Badge";
import { Dialog } from "@/components/ui/Dialog";
import { formatFull, formatTime } from "@/lib/format";
import type { Tone } from "@/lib/labels";
import { toolLabel } from "@/lib/labels";
import type { CalItem, CalKind } from "./model";
import { KIND } from "./styles";

const TONE: Record<CalKind, Tone> = { confirmed: "success", moved: "info", cancelled: "danger", pending: "warning", external: "neutral" };

function Row({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 py-2.5">
      <span className="mt-0.5 text-slate">{icon}</span>
      <div className="min-w-0">
        <p className="label-xs">{label}</p>
        <div className="mt-0.5 text-[13.5px] break-words text-ink">{children}</div>
      </div>
    </div>
  );
}

export function EventDialog({ item, onClose }: { item: CalItem | null; onClose: () => void }) {
  const it = item;
  return (
    <Dialog
      open={!!it}
      onOpenChange={(o) => !o && onClose()}
      title={it?.title ?? ""}
      description={it ? KIND[it.kind].label : undefined}
      footer={
        it && (
          <div className="flex flex-wrap justify-end gap-2">
            {(it.kind === "pending" || it.pendingChange) && (
              <Link to="/validations" onClick={onClose} className="inline-flex h-9 items-center gap-2 rounded-lg bg-navy px-3.5 text-sm font-medium text-white hover:bg-midnight-2">
                <ShieldCheck className="size-4" /> Ouvrir les validations
              </Link>
            )}
            {it.threadId && (
              <Link to={`/emails?thread=${encodeURIComponent(it.threadId)}`} onClick={onClose} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-paper px-3.5 text-sm font-medium hover:bg-warm">
                <Mail className="size-4" /> Voir le fil
              </Link>
            )}
            {it.htmlLink && (
              <a href={it.htmlLink} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-paper px-3.5 text-sm font-medium hover:bg-warm">
                <ExternalLink className="size-4" /> Google Calendar
              </a>
            )}
          </div>
        )
      }
    >
      {it && (
        <div>
          <div className="mb-2 flex flex-wrap gap-2">
            <Badge tone={TONE[it.kind]} dot>{KIND[it.kind].label}</Badge>
            {it.pendingChange && (
              <Badge tone="warning">
                <Hourglass className="size-3" /> {toolLabel(it.pendingChange.tool)} en attente
              </Badge>
            )}
          </div>
          {it.kind === "pending" && (
            <p className="mb-2 rounded-lg border border-amber/25 bg-amber-soft px-3 py-2 text-[12.5px] text-[#9a5a12]">
              Visite proposée par l'agent : elle n'est pas encore dans l'agenda Google. Elle n'y sera inscrite qu'après l'approbation d'un conseiller.
            </p>
          )}
          {it.pendingChange?.tool === "deplacer_visite" && typeof it.pendingChange.args.nouveau_debut === "string" && (
            <p className="mb-2 rounded-lg border border-amber/25 bg-amber-soft px-3 py-2 text-[12.5px] text-[#9a5a12]">
              Déplacement proposé vers le {formatFull(it.pendingChange.args.nouveau_debut)} — en attente de validation.
            </p>
          )}
          <div className="divide-y divide-line">
            <Row icon={<CalendarClock className="size-4" />} label="Horaire">
              {it.allDay ? "Journée entière" : <>{formatFull(it.start)} → {formatTime(it.end)}</>}
            </Row>
            <Row icon={<UserRound className="size-4" />} label="Conseiller">{it.advisor}</Row>
            {it.clientEmail && <Row icon={<Mail className="size-4" />} label="Client">{it.clientEmail}</Row>}
            {it.propertyId && (
              <Row icon={<Building2 className="size-4" />} label="Bien">
                <Link to={`/biens/${encodeURIComponent(it.propertyId)}`} onClick={onClose} className="font-medium text-navy hover:underline">{it.propertyId}</Link>
              </Row>
            )}
            {it.location && <Row icon={<MapPin className="size-4" />} label="Lieu">{it.location}</Row>}
          </div>
          {it.kind === "external" && <p className="mt-2 text-[12px] text-slate">Événement créé hors de l'agent : il occupe l'agenda du conseiller.</p>}
        </div>
      )}
    </Dialog>
  );
}
