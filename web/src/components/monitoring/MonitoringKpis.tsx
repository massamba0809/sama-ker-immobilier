import { AlertTriangle, Bot, CheckCircle2, Clock, Coins, ShieldCheck, Workflow, Wrench } from "lucide-react";
import { motion } from "motion/react";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { formatDuration, formatNumber } from "@/lib/format";
import { stagger } from "@/lib/motion";
import { Kpi } from "./Kpi";
import type { Aggregate } from "./stats";

export function MonitoringKpis({ agg }: { agg: Aggregate }) {
  return (
    <div className="space-y-2">
      <motion.div variants={stagger()} initial="hidden" animate="show" className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        <Kpi label="Exécutions" icon={<Workflow className="size-4" />} value={<AnimatedNumber value={agg.total} />} hint={`${agg.finished} terminée(s)`} />
        <Kpi
          label="Taux de réussite"
          icon={<CheckCircle2 className="size-4" />}
          value={agg.successRate == null ? "—" : `${Math.round(agg.successRate * 100)} %`}
          hint="terminé ou transmis / exécutions finies"
        />
        <Kpi label="Durée moyenne" icon={<Clock className="size-4" />} value={agg.avgMachine == null ? "—" : formatDuration(agg.avgMachine)} hint="hors attente du conseiller" />
        <Kpi label="Appels LLM" icon={<Bot className="size-4" />} value={<AnimatedNumber value={agg.llmCalls} />} />
        <Kpi label="Appels d'outils" icon={<Wrench className="size-4" />} value={<AnimatedNumber value={agg.toolCalls} />} />
        <Kpi label="Erreurs" icon={<AlertTriangle className="size-4" />} value={<AnimatedNumber value={agg.errors} />} hint="LLM, outils, politique, libellés" />
        <Kpi label="Validations" icon={<ShieldCheck className="size-4" />} value={`${agg.approved} / ${agg.refused}`} hint="approuvées / refusées" />
      </motion.div>
      <p className="flex flex-wrap items-center gap-x-2 text-[12px] text-slate">
        <Coins className="size-3.5" />
        {agg.tokens ? (
          <span>
            Tokens (usage_metadata Gemini) : <strong className="font-medium text-ink tabular">{formatNumber(agg.tokens.input)}</strong> en entrée ·{" "}
            <strong className="font-medium text-ink tabular">{formatNumber(agg.tokens.output)}</strong> en sortie, sur {agg.tokens.runs} exécution(s).
          </span>
        ) : (
          <span>Aucun décompte de tokens dans les traces.</span>
        )}
        <span className="text-mute">Coût non exposé par le backend.</span>
      </p>
    </div>
  );
}
