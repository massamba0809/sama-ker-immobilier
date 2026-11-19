import { Bot, CheckCircle2, Mail, PenLine, Send, ShieldAlert, ShieldCheck, ShieldX, TriangleAlert, Waypoints } from "lucide-react";
import { motion } from "motion/react";
import { Link } from "react-router";
import { cn } from "@/lib/cn";
import { formatRelative, parseAddress } from "@/lib/format";
import { toolLabel } from "@/lib/labels";
import { fadeUp, stagger } from "@/lib/motion";
import type { DashboardRecent } from "@/lib/types";

function describe(e: DashboardRecent): { icon: typeof Mail; tone: string; title: string } {
  switch (e.event) {
    case "email_received":
      return { icon: Mail, tone: "text-info bg-info-soft", title: `Email de ${parseAddress(e.sender).name}` };
    case "approval_requested":
      return { icon: ShieldAlert, tone: "text-amber bg-amber-soft", title: `Validation demandée · ${toolLabel(e.tool ?? "")}` };
    case "approval_decision":
      return e.approved
        ? { icon: ShieldCheck, tone: "text-emerald bg-emerald-soft", title: `Approuvé · ${toolLabel(e.tool ?? "")}` }
        : { icon: ShieldX, tone: "text-slate bg-soft", title: `Refusé · ${toolLabel(e.tool ?? "")}${e.reason ? " (avec consigne)" : ""}` };
    case "tool_result":
      if (e.tool === "creer_brouillon") return { icon: PenLine, tone: "text-[#8a6a2f] bg-gold-soft", title: "Brouillon de réponse préparé" };
      if (e.tool === "transmettre_a_conseiller") return { icon: Waypoints, tone: "text-info bg-info-soft", title: "Transmis à un conseiller" };
      return e.ok
        ? { icon: e.tool === "envoyer_brouillon" ? Send : CheckCircle2, tone: "text-emerald bg-emerald-soft", title: `${toolLabel(e.tool ?? "")} · confirmé` }
        : { icon: TriangleAlert, tone: "text-danger bg-danger-soft", title: `${toolLabel(e.tool ?? "")} · échec` };
    case "injection_detected":
      return { icon: ShieldAlert, tone: "text-danger bg-danger-soft", title: "Tentative d'injection détectée" };
    case "run_result":
      return e.status === "done" || e.status === "escalated"
        ? { icon: Bot, tone: "text-slate bg-soft", title: e.status === "done" ? "Traitement terminé" : "Traitement transmis" }
        : { icon: TriangleAlert, tone: "text-danger bg-danger-soft", title: e.status === "llm_error" ? "Modèle indisponible" : "Limite d'étapes atteinte" };
    default:
      return { icon: TriangleAlert, tone: "text-danger bg-danger-soft", title: e.event };
  }
}

export function RecentActivity({ items }: { items: DashboardRecent[] }) {
  return (
    <motion.ol variants={stagger(0.035)} initial="hidden" animate="show" className="space-y-0.5">
      {items.map((e, i) => {
        const d = describe(e);
        return (
          <motion.li key={`${e.ts}-${i}`} variants={fadeUp}>
            <Link to={`/emails?thread=${encodeURIComponent(e.thread_id)}`} className="group flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-warm">
              <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", d.tone)}>
                <d.icon className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-ink">{d.title}</p>
                <p className="truncate text-[12px] text-slate">{e.subject || e.thread_subject || e.thread_id}</p>
              </div>
              <span className="shrink-0 text-[11.5px] text-mute tabular">{formatRelative(e.ts)}</span>
            </Link>
          </motion.li>
        );
      })}
    </motion.ol>
  );
}
