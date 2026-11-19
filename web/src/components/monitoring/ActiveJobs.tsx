import { AnimatePresence, motion } from "motion/react";
import { Spinner } from "@/components/ui/Spinner";
import { useJobs } from "@/hooks/queries";
import { formatRelative } from "@/lib/format";
import { t } from "@/lib/motion";

export function ActiveJobs() {
  const jobs = useJobs();
  const active = (jobs.data?.items ?? []).filter((j) => j.status === "queued" || j.status === "running");
  return (
    <AnimatePresence initial={false}>
      {active.length > 0 && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={t.base} className="overflow-hidden">
          <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-emerald/25 bg-emerald-soft/60 px-4 py-2.5">
            <span className="label-xs text-[#0f7a59]">En cours</span>
            {active.map((j) => (
              <span key={j.id} className="inline-flex items-center gap-2 rounded-full bg-paper px-2.5 py-1 text-[12px] ring-1 ring-line">
                <Spinner className="size-3 text-emerald" />
                {j.kind === "inbox" ? "Traitement de la boîte" : `Reprise du fil ${j.thread_id?.slice(0, 8) ?? ""}`}
                <span className="text-mute">· {j.status === "queued" ? "en file" : formatRelative(j.started_at ?? j.created_at)}</span>
              </span>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
