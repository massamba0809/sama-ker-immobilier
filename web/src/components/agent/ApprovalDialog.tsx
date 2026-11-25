import { AlertTriangle, ArrowRight, Check, CheckCircle2, Fingerprint, MessageSquareWarning, ShieldAlert, X, XCircle } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { useRun, useRuns } from "@/hooks/queries";
import { describeJob, useDecide } from "@/hooks/useAgentJobs";
import { cn } from "@/lib/cn";
import { formatDateTime, formatFull, parseAddress } from "@/lib/format";
import { APPROVAL_CONSEQUENCE, toolLabel } from "@/lib/labels";
import { t } from "@/lib/motion";
import type { ApprovalItem, DraftPreview, Job } from "@/lib/types";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Spinner } from "../ui/Spinner";
import { JsonView, KeyValues } from "./JsonView";
import { StageTimeline } from "./StageTimeline";
import { ToolChip } from "./ToolChip";

const isDraft = (p: ApprovalItem["preview"]): p is DraftPreview => !!p && typeof p === "object";

function Section({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("mt-5 first:mt-0", className)}>
      <h4 className="label-xs mb-2">{title}</h4>
      {children}
    </section>
  );
}

/** Dernière exécution du fil, suivie en direct pendant la reprise du graphe. */
function LiveRun({ threadId, live }: { threadId: string; live: boolean }) {
  const runs = useRuns();
  const latest = useMemo(() => runs.data?.items.find((r) => r.thread_id === threadId), [runs.data, threadId]);
  const run = useRun(threadId, latest?.index ?? 0, live);
  if (!latest || !run.data) return null;
  return <StageTimeline stages={run.data.stages} />;
}

function Outcome({ job }: { job: Job }) {
  const d = describeJob(job);
  const effects = job.results.flatMap((r) => r.effects.filter((e) => e.risk === "write"));
  const icon =
    d.tone === "success" ? <CheckCircle2 className="size-5 text-emerald" /> : d.tone === "danger" ? <XCircle className="size-5 text-danger" /> : <AlertTriangle className="size-5 text-amber" />;
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={t.base} className={cn("rounded-xl border p-4", d.tone === "success" ? "border-emerald/25 bg-emerald-soft/60" : d.tone === "danger" ? "border-danger/25 bg-danger-soft/60" : "border-amber/25 bg-amber-soft/60")}>
      <div className="flex items-start gap-3">
        {icon}
        <div className="min-w-0">
          <p className="text-[14px] font-semibold text-ink">{d.title}</p>
          <p className="mt-0.5 text-[12.5px] leading-relaxed text-slate">{d.body}</p>
        </div>
      </div>
      {effects.length > 0 && (
        <div className="mt-3">
          <p className="label-xs mb-1.5">Résultat renvoyé par l'outil</p>
          <JsonView value={effects.map((e) => ({ outil: e.tool, resultat: e.result }))} />
        </div>
      )}
    </motion.div>
  );
}

export function ApprovalDialog({
  item,
  open,
  onOpenChange,
  initialMode = "review",
}: {
  item: ApprovalItem | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initialMode?: "review" | "refuse";
}) {
  const decide = useDecide();
  const [mode, setMode] = useState<"review" | "refuse">("review");
  const [reason, setReason] = useState("");
  const [showRaw, setShowRaw] = useState(false);
  const [frozen, setFrozen] = useState<ApprovalItem | null>(item);

  // la demande affichée reste celle que le conseiller a vue, même si la liste se rafraîchit
  useEffect(() => {
    if (open && item && !decide.isPending && !decide.data) setFrozen(item);
  }, [open, item, decide.isPending, decide.data]);
  useEffect(() => {
    if (open) setMode(initialMode);
  }, [open, initialMode]);
  useEffect(() => {
    if (!open) {
      const id = window.setTimeout(() => {
        setMode("review");
        setReason("");
        setShowRaw(false);
        decide.reset();
      }, 250);
      return () => window.clearTimeout(id);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const it = frozen;
  if (!it) return null;
  const draft = isDraft(it.preview) ? it.preview : null;
  const sender = parseAddress(it.sender);
  const working = decide.isPending;
  const job = decide.data;
  const locked = it.can_decide === false;

  const submit = (approved: boolean) =>
    decide.mutate({ threadId: it.thread_id, callId: it.call_id, fingerprint: it.fingerprint, approved, reason: approved ? "" : reason.trim() });

  const footer = job ? (
    <div className="flex justify-end">
      <Button variant="primary" onClick={() => onOpenChange(false)}>
        Fermer
      </Button>
    </div>
  ) : mode === "refuse" ? (
    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <Button variant="ghost" onClick={() => setMode("review")} disabled={working}>
        Retour
      </Button>
      <Button variant="danger" loading={working} disabled={locked} onClick={() => submit(false)}>
        <X className="size-4" /> {reason.trim() ? "Refuser avec consigne" : "Refuser"}
      </Button>
    </div>
  ) : (
    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
      <p className="mr-auto hidden text-[12px] text-slate sm:block">
        {locked
          ? it.assigned_to
            ? `Action attribuée à ${it.assigned_to} : seul ce conseiller peut décider.`
            : "Seul un conseiller identifié peut décider."
          : "Rien n'est exécuté tant que vous n'approuvez pas."}
      </p>
      <Button variant="danger" onClick={() => setMode("refuse")} disabled={working || it.processing || locked}>
        <X className="size-4" /> Refuser
      </Button>
      <Button variant="success" loading={working} disabled={it.processing || locked} onClick={() => submit(true)}>
        <Check className="size-4" /> Approuver et exécuter
      </Button>
    </div>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !working && onOpenChange(o)}
      title={
        <span className="flex items-center gap-2">
          <ShieldAlert className="size-[18px] text-amber" /> {toolLabel(it.tool)}
        </span>
      }
      description={it.subject ? `Fil « ${it.subject} » — ${sender.name}` : `Fil ${it.thread_id}`}
      footer={footer}
    >
      <AnimatePresence mode="wait" initial={false}>
        {working || job ? (
          <motion.div key="progress" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={t.base}>
            {working && (
              <div className="mb-4 flex items-center gap-3 rounded-xl border border-line bg-warm px-4 py-3">
                <Spinner className="size-4 text-emerald" />
                <div>
                  <p className="text-[13.5px] font-medium">Reprise de l'exécution LangGraph…</p>
                  <p className="text-[12px] text-slate">Le checkpoint du fil reprend avec votre décision. Le résultat affiché sera celui renvoyé par l'outil.</p>
                </div>
              </div>
            )}
            {job && <Outcome job={job} />}
            <div className="mt-5">
              <h4 className="label-xs mb-3">Exécution en direct (trace)</h4>
              <LiveRun threadId={it.thread_id} live={working} />
            </div>
          </motion.div>
        ) : (
          <motion.div key="review" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={t.fast}>
            {decide.isError && (
              <div role="alert" className="mb-4 flex gap-2 rounded-lg border border-danger/25 bg-danger-soft px-3 py-2.5 text-[12.5px] text-danger">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {(decide.error as Error).message}
              </div>
            )}
            {it.processing && (
              <div className="mb-4 rounded-lg border border-amber/25 bg-amber-soft px-3 py-2.5 text-[12.5px] text-[#9a5a12]">Ce fil est en cours de traitement : patientez avant de décider.</div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <ToolChip tool={it.tool} raw />
              <Badge tone="warning" dot>
                Validation requise
              </Badge>
              {it.created_at && <span className="text-[12px] text-slate">demandée le {formatDateTime(it.created_at)}</span>}
            </div>

            <Section title="Conséquence de l'approbation">
              <div className="flex gap-2.5 rounded-lg border border-gold/30 bg-gold-soft/60 px-3 py-2.5 text-[13px] leading-relaxed text-ink">
                <ArrowRight className="mt-0.5 size-4 shrink-0 text-gold" />
                {APPROVAL_CONSEQUENCE[it.tool] ?? "Action réelle exécutée par l'outil après votre accord."}
              </div>
            </Section>

            <Section title="Pourquoi cette action">
              <p className="text-[13px] leading-relaxed text-ink/85">
                L'agent a proposé cet appel d'outil en traitant la demande de <strong className="font-medium">{sender.name}</strong>
                {sender.email && sender.email !== sender.name && <span className="text-slate"> ({sender.email})</span>}
                {it.subject && <> — « {it.subject} »</>}.{" "}
                <Link to={`/emails?thread=${encodeURIComponent(it.thread_id)}`} onClick={() => onOpenChange(false)} className="font-medium text-navy underline-offset-2 hover:underline">
                  Voir le fil et le raisonnement
                </Link>
              </p>
            </Section>

            {draft && (
              <Section title="Email qui sera envoyé (texte exact du brouillon)">
                <div className="overflow-hidden rounded-xl border border-line">
                  <div className="space-y-1 border-b border-line bg-warm px-4 py-2.5 text-[12.5px]">
                    <div className="flex gap-2">
                      <span className="w-12 shrink-0 text-slate">À</span>
                      <span className="font-medium break-all">{String(draft.to ?? "—")}</span>
                    </div>
                    <div className="flex gap-2">
                      <span className="w-12 shrink-0 text-slate">Objet</span>
                      <span className="font-medium">{String(draft.subject ?? "—")}</span>
                    </div>
                  </div>
                  <div className="scroll-thin max-h-72 overflow-y-auto bg-paper px-4 py-3 text-[13.5px] leading-relaxed whitespace-pre-wrap text-ink">{String(draft.body ?? "")}</div>
                </div>
              </Section>
            )}

            <Section title="Paramètres exacts transmis à l'outil">
              <KeyValues data={it.args} />
              <button onClick={() => setShowRaw((v) => !v)} className="mt-2 text-[12px] font-medium text-slate hover:text-ink">
                {showRaw ? "Masquer" : "Afficher"} la demande brute
              </button>
              <AnimatePresence initial={false}>
                {showRaw && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={t.base} className="overflow-hidden">
                    <JsonView className="mt-2" value={{ thread_id: it.thread_id, call_id: it.call_id, tool: it.tool, args: it.args, preview: it.preview }} />
                  </motion.div>
                )}
              </AnimatePresence>
            </Section>

            <Section title="Garantie">
              <p className="flex items-start gap-2 text-[12px] leading-relaxed text-slate">
                <Fingerprint className="mt-0.5 size-3.5 shrink-0" />
                <span>
                  Votre accord est lié à l'empreinte <code className="rounded bg-soft px-1 font-mono text-[11px] text-ink">{it.fingerprint}</code> (outil + paramètres + contenu affiché). Si l'action change avant
                  l'exécution, elle est refusée et une nouvelle validation est demandée.
                  {it.created_at && <> Demande créée {formatFull(it.created_at)}.</>}
                </span>
              </p>
            </Section>

            <AnimatePresence>
              {mode === "refuse" && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={t.base} className="overflow-hidden">
                  <Section title="Consigne pour l'agent (facultatif)">
                    <div className="flex items-start gap-2 rounded-lg bg-warm p-3 text-[12px] text-slate">
                      <MessageSquareWarning className="mt-0.5 size-4 shrink-0" />
                      Avec une consigne, l'agent prépare une version corrigée qui vous sera soumise à nouveau. Sans consigne, l'action est simplement abandonnée.
                    </div>
                    <textarea
                      autoFocus
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      maxLength={1000}
                      rows={3}
                      placeholder="Ex. : proposer plutôt un créneau samedi matin ; vouvoyer le client…"
                      className="input mt-2 h-auto min-h-[84px] resize-y py-2 leading-relaxed"
                    />
                  </Section>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </Dialog>
  );
}
