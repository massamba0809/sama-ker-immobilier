import { CalendarDays, CalendarRange, ChevronLeft, ChevronRight, LayoutGrid, List, RefreshCw, Rows3 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { AgendaList } from "@/components/calendar/AgendaList";
import { EventDialog } from "@/components/calendar/EventDialog";
import { AdvisorFilter, Legend } from "@/components/calendar/Legend";
import { type CalItem, type CalView, queryRange, rangeFor, rangeTitle, shift, startOfDay, toItems } from "@/components/calendar/model";
import { MonthGrid } from "@/components/calendar/MonthGrid";
import { TimeGrid } from "@/components/calendar/TimeGrid";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { Segmented } from "@/components/ui/Segmented";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useCalendar } from "@/hooks/queries";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { ease } from "@/lib/motion";

function GridSkeleton() {
  return (
    <div className="space-y-2 p-4" aria-busy="true">
      <Skeleton className="h-8 w-full" />
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-14 w-full" />
      ))}
    </div>
  );
}

export default function Calendar() {
  const small = useMediaQuery("(max-width: 767px)");
  const [view, setView] = useState<CalView>(() => (window.matchMedia("(max-width: 767px)").matches ? "agenda" : "week"));
  const [anchor, setAnchor] = useState(() => startOfDay(new Date()));
  const [dir, setDir] = useState<1 | -1 | 0>(0);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<CalItem | null>(null);

  // passage en petit écran : les grilles semaine/mois deviennent la liste agenda
  useEffect(() => {
    if (small && (view === "week" || view === "month")) setView("agenda");
  }, [small, view]);

  const range = useMemo(() => rangeFor(view, anchor), [view, anchor]);
  const q = queryRange(range);
  const cal = useCalendar(q.start, q.end);

  const advisors = cal.data?.advisors ?? [];
  const items = useMemo(() => (cal.data ? toItems(cal.data).filter((i) => !hidden.has(i.advisor)) : []), [cal.data, hidden]);

  const go = (d: 1 | -1) => {
    setDir(d);
    setAnchor((a) => shift(view, a, d));
  };
  const toggle = (a: string) =>
    setHidden((h) => {
      const n = new Set(h);
      if (n.has(a)) n.delete(a);
      else n.add(a);
      return n;
    });

  const viewOptions = (small
    ? [
        { value: "agenda", label: "Agenda", icon: <List className="size-3.5" /> },
        { value: "day", label: "Jour", icon: <Rows3 className="size-3.5" /> },
      ]
    : [
        { value: "day", label: "Jour", icon: <Rows3 className="size-3.5" /> },
        { value: "week", label: "Semaine", icon: <CalendarRange className="size-3.5" /> },
        { value: "month", label: "Mois", icon: <LayoutGrid className="size-3.5" /> },
        { value: "agenda", label: "Agenda", icon: <List className="size-3.5" /> },
      ]) as Array<{ value: CalView; label: string; icon: React.ReactNode }>;

  const viewKey = `${view}-${range.start.toISOString()}`;

  let body: React.ReactNode;
  if (cal.isError && !cal.data) body = <ErrorState error={cal.error} onRetry={() => void cal.refetch()} />;
  else if (!cal.data) body = <GridSkeleton />;
  else if (view === "month") body = <MonthGrid days={range.days} month={anchor.getUTCMonth()} items={items} onOpen={setOpen} onPickDay={(d) => { setDir(0); setAnchor(d); setView("day"); }} />;
  else if (view === "agenda")
    body = items.length ? <AgendaList days={range.days} items={items} onOpen={setOpen} /> : (
      <EmptyState icon={<CalendarDays className="size-5" />} title="Aucune visite sur ces 14 jours" body="Les visites apparaissent ici dès qu'un conseiller approuve une réservation proposée par l'agent." />
    );
  else body = <TimeGrid days={range.days} items={items} onOpen={setOpen} />;

  const emptyGrid = cal.data && !items.length && (view === "day" || view === "week" || view === "month");

  return (
    <div>
      <PageHeader
        eyebrow="Google Calendar · un agenda par conseiller"
        title="Calendrier des visites"
        subtitle="Agendas réels des conseillers et visites proposées par l'agent. Consultation seule : toute création, tout déplacement ou toute annulation passe par une validation."
        actions={
          <Button size="sm" variant="ghost" onClick={() => void cal.refetch()} loading={cal.isFetching} aria-label="Actualiser">
            {!cal.isFetching && <RefreshCw className="size-3.5" />} Actualiser
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <Button size="icon" variant="outline" onClick={() => go(-1)} aria-label="Période précédente"><ChevronLeft className="size-4" /></Button>
            <Button size="icon" variant="outline" onClick={() => go(1)} aria-label="Période suivante"><ChevronRight className="size-4" /></Button>
          </div>
          <Button size="sm" variant="outline" onClick={() => { setDir(0); setAnchor(startOfDay(new Date())); }}>Aujourd'hui</Button>
          <h2 className="ml-1 text-[15px] font-semibold tracking-tight text-ink">{rangeTitle(view, anchor)}</h2>
        </div>
        <Segmented value={view} onChange={(v) => { setDir(0); setView(v); }} options={viewOptions} size="sm" />
      </div>

      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <AdvisorFilter advisors={advisors} hidden={hidden} onToggle={toggle} />
        <Legend />
      </div>

      <Card className="relative overflow-hidden">
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.div
            key={viewKey}
            custom={dir}
            initial={{ opacity: 0, x: dir * 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -24 }}
            transition={{ duration: 0.22, ease }}
          >
            {body}
          </motion.div>
        </AnimatePresence>
        {emptyGrid && (
          <div className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-center">
            <p className="rounded-full border border-line bg-paper/95 px-4 py-2 text-[12.5px] text-slate shadow-card">Aucune visite sur cette période</p>
          </div>
        )}
      </Card>
      {cal.isError && cal.data && <p className="mt-2 text-[12px] text-danger">Actualisation impossible : {(cal.error as Error).message}</p>}

      <EventDialog item={open} onClose={() => setOpen(null)} />
    </div>
  );
}
