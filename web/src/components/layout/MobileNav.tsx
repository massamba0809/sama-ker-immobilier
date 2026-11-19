import { motion } from "motion/react";
import { NavLink } from "react-router";
import { useApprovals } from "@/hooks/queries";
import { cn } from "@/lib/cn";
import { t } from "@/lib/motion";
import { MOBILE_NAV, NAV } from "./nav";

/** Barre de navigation compacte (mobile / tablette portrait). */
export function MobileNav() {
  const count = useApprovals().data?.count ?? 0;
  const items = NAV.filter((n) => MOBILE_NAV.includes(n.to));
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-navy/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Navigation">
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {items.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.to === "/"} className="relative">
            {({ isActive }) => (
              <div className={cn("flex h-[60px] flex-col items-center justify-center gap-1 text-[10.5px] font-medium", isActive ? "text-white" : "text-white/55")}>
                {isActive && <motion.span layoutId="mnav" transition={t.spring} className="absolute top-0 h-[2px] w-8 rounded-b bg-gold" />}
                <span className="relative">
                  <item.icon className="size-5" strokeWidth={1.8} />
                  {item.badge === "approvals" && count > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-amber px-1 text-[10px] font-semibold text-white">{count}</span>
                  )}
                </span>
                {item.short}
              </div>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
