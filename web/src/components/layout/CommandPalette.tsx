import * as RD from "@radix-ui/react-dialog";
import { Building2, CornerDownLeft, Mail, Search } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useProperties, useRuns } from "@/hooks/queries";
import { cn } from "@/lib/cn";
import { formatFcfa, parseAddress } from "@/lib/format";
import { ease } from "@/lib/motion";
import { NAV } from "./nav";

interface Hit {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  to: string;
}

const norm = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Recherche globale : pages, biens du catalogue (MCP) et fils traités par l'agent (traces). */
export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(0);
  const navigate = useNavigate();
  const props = useProperties();
  const runs = useRuns();

  const hits = useMemo<Hit[]>(() => {
    const n = norm(q.trim());
    const pages: Hit[] = NAV.map((p) => ({ id: p.to, group: "Pages", label: p.label, icon: <p.icon className="size-4" />, to: p.to }));
    const biens: Hit[] = (props.data?.items ?? []).map((b) => ({
      id: b.id,
      group: "Biens",
      label: `${b.id} · ${b.type} ${b.pieces} p. — ${b.quartier}`,
      hint: formatFcfa(b.loyer),
      icon: <Building2 className="size-4" />,
      to: `/biens/${b.id}`,
    }));
    const seen = new Set<string>();
    const fils: Hit[] = (runs.data?.items ?? [])
      .filter((r) => (seen.has(r.thread_id) ? false : (seen.add(r.thread_id), true)))
      .map((r) => ({
        id: r.thread_id,
        group: "Fils traités",
        label: r.subject || "(sans objet)",
        hint: parseAddress(r.sender).name,
        icon: <Mail className="size-4" />,
        to: `/emails?thread=${r.thread_id}`,
      }));
    if (!n) return [...pages, ...fils.slice(0, 5)];
    const match = (h: Hit) => norm(`${h.label} ${h.hint ?? ""}`).includes(n);
    return [...pages.filter(match), ...biens.filter(match).slice(0, 8), ...fils.filter(match).slice(0, 8)];
  }, [q, props.data, runs.data]);

  const go = (h: Hit | undefined) => {
    if (!h) return;
    onOpenChange(false);
    setQ("");
    navigate(h.to);
  };

  let lastGroup = "";
  return (
    <RD.Root open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setQ(""); }}>
      <AnimatePresence>
        {open && (
          <RD.Portal forceMount>
            <RD.Overlay asChild forceMount>
              <motion.div className="fixed inset-0 z-50 bg-navy/35 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} />
            </RD.Overlay>
            <div className="pointer-events-none fixed inset-0 z-50 flex justify-center px-4 pt-[12vh]">
              <RD.Content asChild forceMount>
                <motion.div
                  initial={{ opacity: 0, y: -8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.2, ease }}
                  className="pointer-events-auto flex h-fit max-h-[70vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-line bg-paper shadow-pop"
                >
                  <RD.Title className="sr-only">Recherche globale</RD.Title>
                  <RD.Description className="sr-only">Rechercher une page, un bien ou un fil d'emails</RD.Description>
                  <div className="flex items-center gap-3 border-b border-line px-4">
                    <Search className="size-4 text-mute" />
                    <input
                      autoFocus
                      value={q}
                      onChange={(e) => { setQ(e.target.value); setCursor(0); }}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowDown") { e.preventDefault(); setCursor((c) => Math.min(c + 1, hits.length - 1)); }
                        if (e.key === "ArrowUp") { e.preventDefault(); setCursor((c) => Math.max(c - 1, 0)); }
                        if (e.key === "Enter") go(hits[cursor]);
                      }}
                      placeholder="SK-013, Mermoz, nom du client, Validations…"
                      className="h-13 flex-1 bg-transparent py-4 text-[15px] outline-none placeholder:text-mute"
                      aria-label="Rechercher"
                    />
                  </div>
                  <div className="scroll-thin overflow-y-auto p-2" role="listbox">
                    {hits.length === 0 && <p className="px-3 py-8 text-center text-[13px] text-slate">Aucun résultat.</p>}
                    {hits.map((h, i) => {
                      const header = h.group !== lastGroup ? (lastGroup = h.group) : null;
                      return (
                        <div key={`${h.group}-${h.id}`}>
                          {header && <div className="label-xs px-3 pt-3 pb-1.5">{header}</div>}
                          <button
                            role="option"
                            aria-selected={i === cursor}
                            onMouseEnter={() => setCursor(i)}
                            onClick={() => go(h)}
                            className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13.5px] transition-colors", i === cursor ? "bg-warm text-ink" : "text-ink/85")}
                          >
                            <span className="text-slate">{h.icon}</span>
                            <span className="min-w-0 flex-1 truncate">{h.label}</span>
                            {h.hint && <span className="shrink-0 text-[12px] text-slate">{h.hint}</span>}
                            {i === cursor && <CornerDownLeft className="size-3.5 text-mute" />}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              </RD.Content>
            </div>
          </RD.Portal>
        )}
      </AnimatePresence>
    </RD.Root>
  );
}
