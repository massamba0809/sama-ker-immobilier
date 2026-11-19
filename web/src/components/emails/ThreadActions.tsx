import { ArrowUpRight, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { ApprovalDialog } from "@/components/agent/ApprovalDialog";
import { ToolChip } from "@/components/agent/ToolChip";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { formatDateTime, formatDuration } from "@/lib/format";
import { RUN_STATUS } from "@/lib/labels";
import type { ApprovalItem, DraftPreview, EmailThread } from "@/lib/types";

function parsePreview(raw: string | null): DraftPreview | string | null {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    return v && typeof v === "object" ? (v as DraftPreview) : raw;
  } catch {
    return raw;
  }
}

function toItems(th: EmailThread): ApprovalItem[] {
  const first = [...th.messages].sort((a, b) => a.internal_ts - b.internal_ts)[0];
  return th.pending.map((p) => ({
    thread_id: th.thread_id,
    call_id: p.call_id,
    tool: p.tool,
    args: p.args,
    preview: parsePreview(p.preview),
    fingerprint: p.fingerprint,
    created_at: p.created_at,
    sender: first?.from ?? null,
    subject: first?.subject ?? null,
    processing: th.agent.status === "running",
  }));
}

/** Validations en attente sur ce fil. */
export function ThreadApprovals({ thread }: { thread: EmailThread }) {
  const [open, setOpen] = useState<ApprovalItem | null>(null);
  const items = toItems(thread);
  if (!items.length) return null;
  return (
    <div className="rounded-xl border border-amber/30 bg-amber-soft/60 p-3.5">
      <p className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-[#9a5a12]">
        <ShieldAlert className="size-4" /> {items.length} action(s) attendent votre validation
      </p>
      <ul className="space-y-2">
        {items.map((it) => (
          <li key={it.call_id} className="flex flex-wrap items-center gap-2 rounded-lg bg-paper px-3 py-2 ring-1 ring-line">
            <ToolChip tool={it.tool} />
            <span className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-slate">{Object.values(it.args).map(String).join(" · ")}</span>
            <Button size="sm" variant="primary" onClick={() => setOpen(it)} disabled={it.processing}>
              Examiner
            </Button>
          </li>
        ))}
      </ul>
      <ApprovalDialog item={open} open={!!open} onOpenChange={(o) => !o && setOpen(null)} />
    </div>
  );
}

/** Exécutions de l'agent sur ce fil (issues des traces). */
export function ThreadRuns({ thread }: { thread: EmailThread }) {
  if (!thread.runs.length) return <p className="text-[13px] text-slate">Aucune exécution enregistrée pour ce fil.</p>;
  return (
    <ul className="space-y-2">
      {[...thread.runs].reverse().map((r) => {
        const st = RUN_STATUS[r.status];
        return (
          <li key={r.run_id}>
            <Link to={`/monitoring/${encodeURIComponent(r.thread_id)}/${r.index}`} className="card card-hover flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2.5">
              <Badge tone={st.tone} dot={r.status === "running" || r.status === "pending_approval"}>{st.label}</Badge>
              <span className="text-[12.5px] text-ink">Exécution #{r.index + 1}</span>
              <span className="text-[12px] text-slate tabular">{formatDateTime(r.started_at)}</span>
              <span className="ml-auto flex items-center gap-3 text-[11.5px] text-slate tabular">
                <span>{r.llm_calls} appel(s) LLM</span>
                <span>{r.tool_calls} outil(s)</span>
                {r.errors > 0 && <span className="text-danger">{r.errors} erreur(s)</span>}
                <span>{formatDuration(Math.max(0, r.duration_s - r.human_wait_s))}</span>
                <ArrowUpRight className="size-3.5" />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
