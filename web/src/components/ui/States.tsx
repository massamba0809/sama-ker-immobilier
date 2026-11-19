import { AlertTriangle, PlugZap, RefreshCw, WifiOff } from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { t } from "@/lib/motion";
import { Button } from "./Button";

export function EmptyState({ icon, title, body, action, className }: { icon?: ReactNode; title: string; body?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={t.base} className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      {icon && <div className="mb-3 grid size-11 place-items-center rounded-2xl bg-soft/70 text-slate">{icon}</div>}
      <p className="text-[14px] font-semibold text-ink">{title}</p>
      {body && <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-slate">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </motion.div>
  );
}

/** Erreur réseau / source non connectée : affichée telle quelle, sans données de remplacement. */
export function ErrorState({ error, onRetry, className, compact }: { error: unknown; onRetry?: () => void; className?: string; compact?: boolean }) {
  const e = error instanceof ApiError ? error : null;
  const icon = e?.isNetwork ? <WifiOff className="size-5" /> : e?.isUnavailable ? <PlugZap className="size-5" /> : <AlertTriangle className="size-5" />;
  const title = e?.isNetwork ? "API injoignable" : e?.isUnavailable ? "Source non connectée" : e?.isUnauthorized ? "Accès refusé" : "Erreur";
  const msg = error instanceof Error ? error.message : String(error);
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={t.base}
      role="alert"
      className={cn("flex flex-col items-center justify-center text-center", compact ? "px-4 py-6" : "px-6 py-12", className)}
    >
      <div className={cn("mb-3 grid size-11 place-items-center rounded-2xl", e?.isUnavailable ? "bg-amber-soft text-amber" : "bg-danger-soft text-danger")}>{icon}</div>
      <p className="text-[14px] font-semibold text-ink">{title}</p>
      <p className="mt-1 max-w-md text-[13px] leading-relaxed text-slate">{msg}</p>
      {onRetry && (
        <Button size="sm" variant="outline" className="mt-4" onClick={onRetry}>
          <RefreshCw className="size-3.5" /> Réessayer
        </Button>
      )}
    </motion.div>
  );
}
