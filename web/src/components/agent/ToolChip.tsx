import { Bot, CalendarDays, Database, Mail } from "lucide-react";
import { cn } from "@/lib/cn";
import { toolFamily, toolLabel } from "@/lib/labels";

const fam = {
  mcp: { icon: Database, cls: "bg-gold-soft text-[#8a6a2f] ring-gold/25" },
  calendar: { icon: CalendarDays, cls: "bg-info-soft text-info ring-info/15" },
  gmail: { icon: Mail, cls: "bg-danger-soft/60 text-[#9b3d2c] ring-danger/10" },
  local: { icon: Bot, cls: "bg-soft text-slate ring-slate/10" },
};

export function ToolChip({ tool, raw, className }: { tool: string; raw?: boolean; className?: string }) {
  const f = fam[toolFamily(tool)];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11.5px] font-medium ring-1 ring-inset", f.cls, className)} title={tool}>
      <f.icon className="size-3" />
      {raw ? <code className="font-mono text-[11px]">{tool}</code> : toolLabel(tool)}
    </span>
  );
}
