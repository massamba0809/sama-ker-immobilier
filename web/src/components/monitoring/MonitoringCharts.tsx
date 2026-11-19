import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardHeader } from "@/components/ui/Card";
import { RUN_STATUS, toolFamily, toolLabel } from "@/lib/labels";
import type { RunStatus } from "@/lib/types";
import type { Aggregate } from "./stats";

const FAMILY_COLOR = { mcp: "#C6A56B", calendar: "#17263B", gmail: "#667085", local: "#98A2B3" } as const;
const STATUS_COLOR: Partial<Record<RunStatus, string>> = {
  done: "#159B72",
  escalated: "#17263B",
  pending_approval: "#C97A1E",
  running: "#7FC4AC",
  llm_error: "#B8432F",
  max_steps: "#D08A7C",
};
const tooltipStyle = { borderRadius: 10, border: "1px solid #E4E3DE", fontSize: 12, boxShadow: "0 6px 20px -8px rgb(16 27 45 / 0.14)" };

export function MonitoringCharts({ agg }: { agg: Aggregate }) {
  const tools = agg.toolUsage.map((d) => ({ ...d, label: toolLabel(d.tool) }));
  return (
    <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
      <Card>
        <CardHeader title="Utilisation des outils" subtitle="Nombre d'exécutions utilisant l'outil (au moins une fois)" />
        <div className="px-3 pb-4" style={{ height: Math.max(160, tools.length * 34 + 30) }}>
          {tools.length === 0 ? (
            <p className="px-2 py-10 text-center text-[13px] text-slate">Aucun appel d'outil dans les traces.</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tools} layout="vertical" margin={{ left: 8, right: 24, top: 4, bottom: 4 }}>
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#667085" }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="label" width={150} tick={{ fontSize: 12, fill: "#101B2D" }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: "rgb(233 235 239 / 0.5)" }} contentStyle={tooltipStyle} formatter={(v: number) => [v, "exécutions utilisant l'outil"]} />
                <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={16} animationDuration={700}>
                  {tools.map((d) => (
                    <Cell key={d.tool} fill={FAMILY_COLOR[toolFamily(d.tool)]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
        <div className="flex flex-wrap gap-3 px-5 pb-4 text-[11.5px] text-slate">
          {(["mcp", "calendar", "gmail", "local"] as const).map((f) => (
            <span key={f} className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-sm" style={{ background: FAMILY_COLOR[f] }} />
              {{ mcp: "MCP · catalogue", calendar: "Google Calendar", gmail: "Gmail", local: "Agent" }[f]}
            </span>
          ))}
        </div>
      </Card>
      <Card>
        <CardHeader title="Statut des exécutions" subtitle="Dernier statut connu de chaque exécution" />
        <div className="flex items-center gap-4 px-5 pb-5">
          <div className="size-36 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={agg.statusDist} dataKey="count" nameKey="status" innerRadius="62%" outerRadius="100%" paddingAngle={2} stroke="none" animationDuration={700}>
                  {agg.statusDist.map((d) => (
                    <Cell key={d.status} fill={STATUS_COLOR[d.status] ?? "#98A2B3"} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} formatter={(v: number, n: string) => [v, RUN_STATUS[n as RunStatus]?.label ?? n]} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="min-w-0 flex-1 space-y-1.5">
            {agg.statusDist.map((d) => (
              <li key={d.status} className="flex items-center gap-2 text-[12.5px]">
                <span className="size-2 shrink-0 rounded-full" style={{ background: STATUS_COLOR[d.status] ?? "#98A2B3" }} />
                <span className="truncate text-ink">{RUN_STATUS[d.status]?.label ?? d.status}</span>
                <span className="ml-auto font-medium tabular">{d.count}</span>
              </li>
            ))}
            {agg.statusDist.length === 0 && <li className="text-[12.5px] text-slate">Aucune exécution.</li>}
          </ul>
        </div>
      </Card>
    </div>
  );
}
