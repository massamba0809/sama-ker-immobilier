import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useReducedMotion } from "motion/react";
import type { DashboardActivityPoint } from "@/lib/types";

const SERIES = [
  { key: "llm_calls", label: "Appels au modèle", color: "#17263B" },
  { key: "tool_calls", label: "Appels d'outils", color: "#C6A56B" },
  { key: "emails", label: "Emails traités", color: "#159B72" },
] as const;

const day = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", timeZone: "UTC" });

export function ActivityChart({ data }: { data: DashboardActivityPoint[] }) {
  const reduce = useReducedMotion();
  const rows = data.map((d) => ({ ...d, label: day.format(new Date(`${d.date}T00:00:00Z`)) }));
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 px-1">
        {SERIES.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5 text-[12px] text-slate">
            <span className="size-2 rounded-full" style={{ background: s.color }} /> {s.label}
          </span>
        ))}
      </div>
      <div className="h-[220px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={rows} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
            <defs>
              {SERIES.map((s) => (
                <linearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity={0.18} />
                  <stop offset="100%" stopColor={s.color} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid stroke="#ECEAE4" vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "#98A2B3", fontSize: 11 }} interval="preserveStartEnd" minTickGap={18} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "#98A2B3", fontSize: 11 }} width={40} />
            <Tooltip
              cursor={{ stroke: "#D8D6CF" }}
              contentStyle={{ borderRadius: 10, border: "1px solid #E4E3DE", boxShadow: "0 8px 24px -10px rgba(16,27,45,.2)", fontSize: 12 }}
              labelStyle={{ color: "#101B2D", fontWeight: 600, marginBottom: 4 }}
            />
            {SERIES.map((s, i) => (
              <Area
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.label}
                stroke={s.color}
                strokeWidth={1.8}
                fill={`url(#g-${s.key})`}
                isAnimationActive={!reduce}
                animationDuration={900}
                animationBegin={i * 120}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
