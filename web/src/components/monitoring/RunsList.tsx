import { ChevronRight, ShieldAlert } from "lucide-react";
import { motion } from "motion/react";
import { useNavigate } from "react-router";
import { ToolChip } from "@/components/agent/ToolChip";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";
import { formatDateTime, formatDuration, parseAddress } from "@/lib/format";
import { RUN_STATUS } from "@/lib/labels";
import { fadeUp, stagger } from "@/lib/motion";
import type { RunSummary } from "@/lib/types";
import { machineDuration } from "./stats";

const href = (r: RunSummary) => `/monitoring/${encodeURIComponent(r.thread_id)}/${r.index}`;

function Tools({ r }: { r: RunSummary }) {
  if (!r.tools_used.length) return <span className="text-[12px] text-mute">—</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {r.tools_used.map((tl) => (
        <ToolChip key={tl} tool={tl} className={cn(r.mcp_tools_used.includes(tl) && "ring-gold/60")} />
      ))}
    </div>
  );
}

function Status({ r }: { r: RunSummary }) {
  const s = RUN_STATUS[r.status];
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge tone={s.tone} dot={r.status === "running" || r.status === "pending_approval"}>
        {s.label}
      </Badge>
      {r.injection_detected && (
        <Badge tone="danger">
          <ShieldAlert className="size-3" /> Injection
        </Badge>
      )}
    </div>
  );
}

function Who({ r }: { r: RunSummary }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-[13.5px] font-medium text-ink">{r.subject || "(sans objet)"}</p>
      <p className="truncate text-[12px] text-slate">
        {parseAddress(r.sender).name} · exécution {r.index + 1}
      </p>
    </div>
  );
}

export function RunsList({ runs }: { runs: RunSummary[] }) {
  const navigate = useNavigate();
  return (
    <>
      {/* desktop : tableau */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-[13px]">
          <thead>
            <tr className="border-b border-line text-[11px] font-semibold tracking-[0.06em] text-slate uppercase">
              <th className="px-5 py-2.5 font-semibold">Fil</th>
              <th className="px-3 py-2.5 font-semibold">Statut</th>
              <th className="px-3 py-2.5 font-semibold">Début</th>
              <th className="px-3 py-2.5 font-semibold">Durée</th>
              <th className="px-3 py-2.5 text-right font-semibold">LLM</th>
              <th className="px-3 py-2.5 font-semibold">Outils</th>
              <th className="px-3 py-2.5 text-right font-semibold">Err.</th>
              <th className="px-3 py-2.5 text-right font-semibold">Valid.</th>
              <th className="w-8" />
            </tr>
          </thead>
          <motion.tbody variants={stagger(0.025)} initial="hidden" animate="show">
            {runs.map((r) => (
              <motion.tr
                key={r.run_id}
                variants={fadeUp}
                onClick={() => navigate(href(r))}
                onKeyDown={(e) => e.key === "Enter" && navigate(href(r))}
                tabIndex={0}
                className="group cursor-pointer border-b border-line/70 transition-colors last:border-0 hover:bg-warm/70"
              >
                <td className="max-w-[280px] px-5 py-3">
                  <Who r={r} />
                </td>
                <td className="px-3 py-3">
                  <Status r={r} />
                </td>
                <td className="px-3 py-3 whitespace-nowrap text-slate tabular">{formatDateTime(r.started_at)}</td>
                <td className="px-3 py-3 whitespace-nowrap tabular" title={`Total ${formatDuration(r.duration_s)} dont attente conseiller ${formatDuration(r.human_wait_s)}`}>
                  {formatDuration(machineDuration(r))}
                </td>
                <td className="px-3 py-3 text-right tabular">{r.llm_calls}</td>
                <td className="max-w-[260px] px-3 py-3">
                  <Tools r={r} />
                </td>
                <td className={cn("px-3 py-3 text-right tabular", r.errors ? "font-medium text-danger" : "text-mute")}>{r.errors}</td>
                <td className="px-3 py-3 text-right whitespace-nowrap tabular text-slate">
                  {r.approvals_requested ? `${r.approvals_approved}✓ ${r.approvals_refused}✗` : "—"}
                </td>
                <td className="pr-4">
                  <ChevronRight className="size-4 text-mute transition-transform group-hover:translate-x-0.5" />
                </td>
              </motion.tr>
            ))}
          </motion.tbody>
        </table>
      </div>
      {/* mobile : cartes */}
      <motion.ul variants={stagger(0.03)} initial="hidden" animate="show" className="divide-y divide-line md:hidden">
        {runs.map((r) => (
          <motion.li key={r.run_id} variants={fadeUp}>
            <button onClick={() => navigate(href(r))} className="w-full space-y-2 px-4 py-3.5 text-left active:bg-warm">
              <div className="flex items-start justify-between gap-2">
                <Who r={r} />
                <ChevronRight className="mt-1 size-4 shrink-0 text-mute" />
              </div>
              <Status r={r} />
              <p className="text-[12px] text-slate tabular">
                {formatDateTime(r.started_at)} · {formatDuration(machineDuration(r))} · {r.llm_calls} LLM · {r.tool_calls} outils
                {r.errors > 0 && <span className="text-danger"> · {r.errors} erreur(s)</span>}
              </p>
              <Tools r={r} />
            </button>
          </motion.li>
        ))}
      </motion.ul>
    </>
  );
}
