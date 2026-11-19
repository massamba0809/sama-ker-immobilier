import type { RunStatus, RunSummary } from "@/lib/types";

export const machineDuration = (r: RunSummary) => Math.max(0, r.duration_s - r.human_wait_s);

export function aggregate(runs: RunSummary[]) {
  const finished = runs.filter((r) => !["running", "pending_approval", "unknown"].includes(r.status));
  const ok = finished.filter((r) => r.status === "done" || r.status === "escalated").length;
  const withTokens = runs.filter((r) => r.tokens);
  const toolCounts = new Map<string, number>();
  for (const r of runs) for (const tl of r.tools_used) toolCounts.set(tl, (toolCounts.get(tl) ?? 0) + 1);
  const statusCounts = new Map<RunStatus, number>();
  for (const r of runs) statusCounts.set(r.status, (statusCounts.get(r.status) ?? 0) + 1);
  return {
    total: runs.length,
    finished: finished.length,
    successRate: finished.length ? ok / finished.length : null,
    avgMachine: finished.length ? finished.reduce((s, r) => s + machineDuration(r), 0) / finished.length : null,
    llmCalls: runs.reduce((s, r) => s + r.llm_calls, 0),
    toolCalls: runs.reduce((s, r) => s + r.tool_calls, 0),
    errors: runs.reduce((s, r) => s + r.errors, 0),
    approved: runs.reduce((s, r) => s + r.approvals_approved, 0),
    refused: runs.reduce((s, r) => s + r.approvals_refused, 0),
    tokens: withTokens.length
      ? { input: withTokens.reduce((s, r) => s + (r.tokens?.input ?? 0), 0), output: withTokens.reduce((s, r) => s + (r.tokens?.output ?? 0), 0), runs: withTokens.length }
      : null,
    toolUsage: [...toolCounts.entries()].map(([tool, count]) => ({ tool, count })).sort((a, b) => b.count - a.count),
    statusDist: [...statusCounts.entries()].map(([status, count]) => ({ status, count })).sort((a, b) => b.count - a.count),
  };
}
export type Aggregate = ReturnType<typeof aggregate>;

export type StatusFilter = "all" | "pending" | "done" | "escalated" | "errors";
export const matchesFilter = (r: RunSummary, f: StatusFilter) =>
  f === "all" ||
  (f === "pending" && (r.status === "pending_approval" || r.status === "running")) ||
  (f === "done" && r.status === "done") ||
  (f === "escalated" && r.status === "escalated") ||
  (f === "errors" && (r.errors > 0 || r.status === "llm_error" || r.status === "max_steps"));
