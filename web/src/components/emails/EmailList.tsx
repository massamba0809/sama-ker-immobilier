import { Inbox } from "lucide-react";
import { motion } from "motion/react";
import { Badge } from "@/components/ui/Badge";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useEmails } from "@/hooks/queries";
import { cn } from "@/lib/cn";
import { formatRelative, initials, parseAddress } from "@/lib/format";
import { RUN_STATUS } from "@/lib/labels";
import { fadeUp, stagger, t } from "@/lib/motion";
import type { EmailFolder, EmailListItem } from "@/lib/types";

const PRIORITY = {
  high: { label: "Haute", cls: "bg-amber" },
  normal: { label: "Normale", cls: "bg-info/60" },
  low: { label: "Basse", cls: "bg-soft" },
} as const;

function Row({ m, active, onSelect }: { m: EmailListItem; active: boolean; onSelect: () => void }) {
  const from = parseAddress(m.from);
  const st = RUN_STATUS[m.agent.status];
  const prio = PRIORITY[m.agent.priority];
  return (
    <motion.li variants={fadeUp}>
      <button onClick={onSelect} aria-current={active ? "true" : undefined} className="group relative flex w-full gap-3 px-4 py-3.5 text-left">
        {active && <motion.span layoutId="email-row" transition={t.spring} className="absolute inset-x-2 inset-y-1 rounded-xl bg-warm ring-1 ring-line" />}
        <span
          className={cn("absolute top-4 bottom-4 left-1 w-[3px] rounded-full", prio.cls, m.agent.priority === "low" && "opacity-0")}
          title={`Priorité de traitement : ${prio.label}`}
          aria-hidden
        />
        <span className="relative grid size-9 shrink-0 place-items-center rounded-full bg-midnight text-[12px] font-semibold text-gold">{initials(from.name)}</span>
        <span className="relative min-w-0 flex-1">
          <span className="flex items-center gap-2">
            {m.unread && <span className="size-1.5 shrink-0 rounded-full bg-info" aria-label="Non lu" />}
            <span className={cn("truncate text-[13.5px]", m.unread ? "font-semibold text-ink" : "font-medium text-ink/90")}>{from.name}</span>
            <span className="ml-auto shrink-0 text-[11.5px] text-mute tabular">{formatRelative(m.internal_ts)}</span>
          </span>
          <span className="mt-0.5 block truncate text-[13px] text-ink/85">{m.subject || "(sans objet)"}</span>
          <span className="mt-0.5 line-clamp-1 text-[12px] text-slate">{m.snippet}</span>
          <span className="mt-2 flex flex-wrap items-center gap-1.5">
            <Badge tone={st.tone} dot={m.agent.status === "running" || m.agent.status === "pending_approval"}>
              {st.label}
            </Badge>
            {m.agent.priority === "high" && (
              <span className="text-[11px] font-medium text-amber" title="Priorité de traitement, déduite de l'état de l'agent">
                Priorité de traitement : haute
              </span>
            )}
          </span>
        </span>
      </button>
    </motion.li>
  );
}

export function EmailList({ folder, selected, onSelect }: { folder: EmailFolder; selected: string | null; onSelect: (threadId: string) => void }) {
  const q = useEmails(folder);
  if (q.isLoading) return <SkeletonRows rows={6} className="p-4" />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} compact />;
  const data = q.data!;
  if (!data.exists)
    return <EmptyState icon={<Inbox className="size-5" />} title={`Libellé « ${data.label} » absent`} body="Ce libellé n'existe pas encore dans Gmail : il sera créé au premier traitement concerné." />;
  if (data.messages.length === 0) return <EmptyState icon={<Inbox className="size-5" />} title="Aucun email ici" body={`Aucun message ne porte le libellé « ${data.label} ».`} />;
  return (
    <motion.ul key={folder} variants={stagger(0.03)} initial="hidden" animate="show" className={cn("divide-y divide-line/60 transition-opacity", q.isFetching && q.isPlaceholderData && "opacity-60")}>
      {data.messages.map((m) => (
        <Row key={m.message_id} m={m} active={m.thread_id === selected} onSelect={() => onSelect(m.thread_id)} />
      ))}
    </motion.ul>
  );
}
