import { Bell, LogOut, Search, UserRound } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { markAllRead, useNotices } from "@/hooks/notifications";
import { useHealth, useMe } from "@/hooks/queries";
import { formatRelative } from "@/lib/format";
import { t } from "@/lib/motion";
import { toneIcon } from "../ui/Toaster";
import { useSignOut } from "./AdvisorGate";
import { AgentStatusPill } from "./AgentStatus";
import { LogoMark } from "./Logo";

export function Header({ onSearch }: { onSearch: () => void }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-warm/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2 lg:hidden" aria-label="Accueil">
          <LogoMark className="size-7" />
          <span className="font-display text-[15px] font-semibold whitespace-nowrap">Sama Kër</span>
        </Link>
        <button
          onClick={onSearch}
          className="group ml-auto flex h-9 items-center gap-2 rounded-lg border border-line bg-paper px-3 text-[13px] text-mute transition-colors hover:border-[#d3d0c8] hover:text-slate lg:ml-0 lg:w-80"
          aria-label="Recherche globale"
        >
          <Search className="size-4" />
          <span className="hidden lg:inline">Rechercher un bien, un fil, un client…</span>
          <kbd className="ml-auto hidden rounded border border-line bg-warm px-1.5 py-0.5 font-mono text-[10.5px] text-slate lg:inline">⌘K</kbd>
        </button>
        <div className="flex items-center gap-2 lg:ml-auto">
          <AgentStatusPill />
          <Notifications />
          <Profile />
        </div>
      </div>
    </header>
  );
}

function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return { open, setOpen, ref };
}

function Notifications() {
  const notices = useNotices();
  const unread = notices.filter((n) => !n.read).length;
  const { open, setOpen, ref } = usePopover();
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => {
          setOpen(!open);
          if (!open) markAllRead();
        }}
        className="relative grid size-9 place-items-center rounded-lg text-slate transition-colors hover:bg-soft/70 hover:text-ink"
        aria-label={`Notifications${unread ? ` (${unread} non lues)` : ""}`}
        aria-expanded={open}
      >
        <Bell className="size-[18px]" />
        {unread > 0 && <span className="absolute top-2 right-2 size-2 rounded-full bg-amber ring-2 ring-warm" />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={t.fast}
            className="absolute right-0 mt-2 w-[min(360px,calc(100vw-24px))] origin-top-right overflow-hidden rounded-xl border border-line bg-paper shadow-pop"
          >
            <div className="border-b border-line px-4 py-3 text-[13px] font-semibold">Notifications de la session</div>
            <div className="scroll-thin max-h-[360px] overflow-y-auto">
              {notices.length === 0 ? (
                <p className="px-4 py-8 text-center text-[13px] text-slate">Les résultats des actions de l'agent apparaîtront ici.</p>
              ) : (
                notices.map((n) => (
                  <div key={n.id} className="flex gap-3 border-b border-line/70 px-4 py-3 last:border-0">
                    <div className="mt-0.5">{toneIcon(n.tone)}</div>
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-ink">{n.title}</p>
                      {n.body && <p className="mt-0.5 line-clamp-2 text-[12px] text-slate">{n.body}</p>}
                      <p className="mt-1 text-[11px] text-mute">{formatRelative(n.ts / 1000)}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Profile() {
  const health = useHealth();
  const me = useMe();
  const signOut = useSignOut();
  const advisor = me.data?.advisor;
  const { open, setOpen, ref } = usePopover();
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} className="grid size-9 place-items-center rounded-full bg-midnight text-gold ring-2 ring-paper" aria-label="Profil" aria-expanded={open}>
        {advisor ? (
          <span className="text-[12px] font-semibold">
            {advisor
              .split(" ")
              .map((w) => w[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()}
          </span>
        ) : (
          <UserRound className="size-4" />
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={t.fast}
            className="absolute right-0 mt-2 w-72 origin-top-right rounded-xl border border-line bg-paper p-4 shadow-pop"
          >
            {advisor ? (
              <>
                <p className="text-[13.5px] font-semibold">{advisor}</p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-slate">
                  Conseiller identifié par son code. Vous validez les actions qui vous sont attribuées et celles de la file commune ; chaque décision est enregistrée à votre nom.
                </p>
              </>
            ) : me.data?.advisors_enabled ? (
              <>
                <p className="text-[13.5px] font-semibold">Accès technique · lecture seule</p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-slate">Connecté avec le jeton de l'API : seul un conseiller identifié par son code peut valider.</p>
              </>
            ) : (
              <>
                <p className="text-[13.5px] font-semibold">Conseiller · session locale</p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-slate">
                  Pas de comptes utilisateurs : l'API n'écoute que sur cette machine
                  {health.data?.auth_required ? " et exige un jeton d'accès." : "."} Chaque action sensible reste soumise à votre validation explicite.
                </p>
              </>
            )}
            <Link to="/parametres" onClick={() => setOpen(false)} className="mt-3 inline-block text-[12.5px] font-medium text-navy hover:underline">
              Paramètres et intégrations →
            </Link>
            {me.data?.advisors_enabled && (
              <button
                onClick={() => {
                  setOpen(false);
                  signOut();
                }}
                className="mt-3 flex items-center gap-1.5 text-[12.5px] font-medium text-danger hover:underline"
              >
                <LogOut className="size-3.5" /> Se déconnecter
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
