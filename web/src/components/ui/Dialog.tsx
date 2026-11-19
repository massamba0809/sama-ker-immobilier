import * as RD from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/cn";
import { ease } from "@/lib/motion";

/** Modale accessible (Radix) ; devient une feuille glissée depuis le bas sur mobile. */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const mobile = useMediaQuery("(max-width: 640px)");
  return (
    <RD.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <RD.Portal forceMount>
            <RD.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-navy/40 backdrop-blur-[2px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              />
            </RD.Overlay>
            <div className={cn("pointer-events-none fixed inset-0 z-50 flex", mobile ? "items-end" : "items-center justify-center p-4")}>
              <RD.Content asChild forceMount>
                <motion.div
                  className={cn(
                    "pointer-events-auto flex flex-col bg-paper shadow-pop outline-none",
                    mobile ? "max-h-[92dvh] w-full rounded-t-2xl" : "max-h-[88vh] w-[min(680px,100%)] rounded-2xl",
                    className,
                  )}
                  initial={mobile ? { y: "100%" } : { opacity: 0, scale: 0.97, y: 8 }}
                  animate={mobile ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }}
                  exit={mobile ? { y: "100%" } : { opacity: 0, scale: 0.98, y: 4 }}
                  transition={{ duration: mobile ? 0.32 : 0.24, ease }}
                >
                  {mobile && <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-soft" aria-hidden />}
                  <div className="flex items-start justify-between gap-4 border-b border-line px-5 pt-4 pb-3.5 sm:px-6">
                    <div className="min-w-0">
                      <RD.Title className="text-[16px] font-semibold tracking-tight text-ink">{title}</RD.Title>
                      <RD.Description className={cn("mt-0.5 text-[13px] text-slate", !description && "sr-only")}>{description ?? "Fenêtre de détail"}</RD.Description>
                    </div>
                    <RD.Close className="-mr-1 grid size-8 shrink-0 place-items-center rounded-lg text-slate transition-colors hover:bg-soft hover:text-ink" aria-label="Fermer">
                      <X className="size-4" />
                    </RD.Close>
                  </div>
                  <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">{children}</div>
                  {footer && <div className="border-t border-line bg-warm/60 px-5 py-3.5 pb-[max(14px,env(safe-area-inset-bottom))] sm:px-6">{footer}</div>}
                </motion.div>
              </RD.Content>
            </div>
          </RD.Portal>
        )}
      </AnimatePresence>
    </RD.Root>
  );
}
