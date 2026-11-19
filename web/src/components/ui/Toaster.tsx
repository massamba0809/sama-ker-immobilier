import { CheckCircle2, Info, TriangleAlert, X, XCircle } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Link } from "react-router";
import { dismissToast, useNotices } from "@/hooks/notifications";
import { cn } from "@/lib/cn";
import type { Tone } from "@/lib/labels";
import { t } from "@/lib/motion";

export const toneIcon = (tone: Tone, className = "size-4") =>
  tone === "success" ? <CheckCircle2 className={cn(className, "text-emerald")} /> :
  tone === "danger" ? <XCircle className={cn(className, "text-danger")} /> :
  tone === "warning" ? <TriangleAlert className={cn(className, "text-amber")} /> :
  <Info className={cn(className, "text-info")} />;

export function Toaster() {
  const toasts = useNotices().filter((n) => n.toast);
  return (
    <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-[calc(76px+env(safe-area-inset-bottom))] z-[60] flex w-[min(380px,calc(100vw-32px))] flex-col gap-2 lg:bottom-5">
      <AnimatePresence initial={false}>
        {toasts.slice(0, 4).map((n) => (
          <motion.div
            key={n.id}
            layout
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 24, transition: t.fast }}
            transition={t.base}
            className="pointer-events-auto flex gap-3 rounded-xl border border-line bg-paper p-3.5 shadow-pop"
          >
            <div className="mt-0.5">{toneIcon(n.tone)}</div>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold text-ink">{n.title}</p>
              {n.body && <p className="mt-0.5 line-clamp-3 text-[12.5px] leading-relaxed text-slate">{n.body}</p>}
              {n.href && (
                <Link to={n.href} onClick={() => dismissToast(n.id)} className="mt-1.5 inline-block text-[12.5px] font-medium text-navy underline-offset-2 hover:underline">
                  Voir le détail
                </Link>
              )}
            </div>
            <button onClick={() => dismissToast(n.id)} className="grid size-6 place-items-center rounded-md text-mute hover:bg-soft hover:text-ink" aria-label="Fermer">
              <X className="size-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
