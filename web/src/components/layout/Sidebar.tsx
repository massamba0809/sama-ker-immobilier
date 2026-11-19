import { ChevronsLeft } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { NavLink } from "react-router";
import { useApprovals } from "@/hooks/queries";
import { cn } from "@/lib/cn";
import { t } from "@/lib/motion";
import { LogoMark } from "./Logo";
import { NAV } from "./nav";

export function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const approvals = useApprovals();
  const count = approvals.data?.count ?? 0;
  return (
    <motion.aside
      animate={{ width: collapsed ? 72 : 248 }}
      transition={t.slow}
      className="sticky top-0 hidden h-dvh shrink-0 flex-col overflow-hidden bg-navy text-white/80 lg:flex"
    >
      <div className="flex h-16 items-center gap-3 px-[18px]">
        <LogoMark className="shrink-0" />
        <AnimatePresence initial={false}>
          {!collapsed && (
            <motion.div initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -6 }} transition={t.fast} className="min-w-0 leading-tight">
              <div className="font-display text-[16px] font-semibold tracking-tight text-white">Sama Kër</div>
              <div className="text-[10.5px] font-medium tracking-[0.14em] text-gold/90 uppercase">Immobilier</div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <nav className="mt-3 flex-1 space-y-0.5 px-3" aria-label="Navigation principale">
        {NAV.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.to === "/"} title={collapsed ? item.label : undefined} className="group relative block">
            {({ isActive }) => (
              <div className={cn("relative flex h-10 items-center gap-3 rounded-lg px-3 text-[13.5px] font-medium transition-colors duration-150", isActive ? "text-white" : "text-white/60 hover:text-white hover:bg-white/[0.04]")}>
                {isActive && <motion.span layoutId="nav-active" transition={t.spring} className="absolute inset-0 rounded-lg bg-midnight-2 ring-1 ring-white/[0.06]" />}
                {isActive && <motion.span layoutId="nav-bar" transition={t.spring} className="absolute top-2.5 bottom-2.5 left-0 w-[3px] rounded-r bg-gold" />}
                <item.icon className="relative size-[18px] shrink-0" strokeWidth={1.8} />
                {!collapsed && <span className="relative truncate">{item.label}</span>}
                {item.badge === "approvals" && count > 0 && (
                  <motion.span
                    key={count}
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={t.spring}
                    className={cn("relative grid h-5 min-w-5 place-items-center rounded-full bg-amber px-1.5 text-[11px] font-semibold text-white tabular", collapsed ? "absolute top-1 right-1 h-4 min-w-4 px-1 text-[10px]" : "ml-auto")}
                    aria-label={`${count} validation(s) en attente`}
                  >
                    {count}
                  </motion.span>
                )}
              </div>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="px-3 pb-4">
        <button onClick={onToggle} className="flex h-9 w-full items-center gap-3 rounded-lg px-3 text-[12.5px] text-white/45 transition-colors hover:bg-white/[0.04] hover:text-white/80" aria-label={collapsed ? "Déplier la barre latérale" : "Replier la barre latérale"}>
          <motion.span animate={{ rotate: collapsed ? 180 : 0 }} transition={t.base} className="shrink-0">
            <ChevronsLeft className="size-4" />
          </motion.span>
          {!collapsed && <span>Replier</span>}
        </button>
      </div>
    </motion.aside>
  );
}
