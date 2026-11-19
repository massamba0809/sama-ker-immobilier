import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { useLocation, useOutlet } from "react-router";
import { page } from "@/lib/motion";
import { Toaster } from "../ui/Toaster";
import { CommandPalette } from "./CommandPalette";
import { Header } from "./Header";
import { MobileNav } from "./MobileNav";
import { Sidebar } from "./Sidebar";

const KEY = "sama-ker.sidebar-collapsed";
const readCollapsed = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

export function AppShell() {
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [search, setSearch] = useState(false);
  const location = useLocation();
  const outlet = useOutlet();

  useEffect(() => {
    try {
      localStorage.setItem(KEY, collapsed ? "1" : "0");
    } catch {
      /* préférence non mémorisée */
    }
  }, [collapsed]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch((s) => !s);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // la page change seulement quand le chemin change (pas les paramètres de recherche)
  const pageKey = location.pathname.split("/").slice(0, 2).join("/");

  return (
    <div className="flex min-h-dvh">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header onSearch={() => setSearch(true)} />
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pt-6 pb-28 sm:px-6 lg:px-8 lg:pb-10">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={pageKey} variants={page} initial="initial" animate="enter" exit="exit">
              {outlet}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      <MobileNav />
      <Toaster />
      <CommandPalette open={search} onOpenChange={setSearch} />
    </div>
  );
}
