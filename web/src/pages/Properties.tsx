import { Building2, Database, LayoutGrid, List, SearchX } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { applyFilters, type Filters, readFilters, type View, writeFilters } from "@/components/properties/filters";
import { PropertyCard, PropertyRow } from "@/components/properties/PropertyCard";
import { PropertyFilters } from "@/components/properties/PropertyFilters";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { Segmented } from "@/components/ui/Segmented";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useProperties } from "@/hooks/queries";

function GridSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="card overflow-hidden">
          <Skeleton className="aspect-[16/9] rounded-none" />
          <div className="space-y-2 p-4">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-4/5" />
            <Skeleton className="mt-3 h-5 w-32" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Properties() {
  const q = useProperties();
  const [sp, setSp] = useSearchParams();
  const f = readFilters(sp);
  const set = (p: Partial<Filters>) => setSp(writeFilters({ ...f, ...p }), { replace: true });
  const items = useMemo(() => q.data?.items ?? [], [q.data]);
  const shown = useMemo(() => applyFilters(items, f), [items, sp]); // eslint-disable-line react-hooks/exhaustive-deps
  const available = items.filter((b) => b.disponible).length;

  return (
    <div>
      <PageHeader
        eyebrow="Catalogue"
        title="Biens immobiliers"
        subtitle="Les biens tels que l'agent les voit : lus via le serveur MCP du catalogue, sans copie locale."
        actions={
          q.data && (
            <Badge tone={q.data.source === "mcp" ? "gold" : "neutral"}>
              <Database className="size-3" />
              {q.data.source === "mcp" ? `Catalogue MCP · SQLite${q.data.transport ? ` (${q.data.transport})` : ""}` : "Catalogue simulé"}
            </Badge>
          )
        }
      />

      {q.isError ? (
        <div className="card">
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        </div>
      ) : (
        <>
          <PropertyFilters items={items} f={f} set={set} />
          <div className="mt-5 mb-3 flex items-center justify-between gap-3">
            <p className="text-[13px] text-slate" aria-live="polite">
              {q.isLoading ? (
                "Chargement du catalogue…"
              ) : (
                <>
                  <span className="font-semibold text-ink tabular">{shown.length}</span> bien{shown.length > 1 ? "s" : ""} sur {items.length} · {available} disponible{available > 1 ? "s" : ""}
                </>
              )}
            </p>
            <Segmented<View>
              size="sm"
              value={f.view}
              onChange={(view) => set({ view })}
              options={[
                { value: "grid", label: <span className="sr-only sm:not-sr-only">Grille</span>, icon: <LayoutGrid className="size-3.5" />, title: "Vue grille" },
                { value: "list", label: <span className="sr-only sm:not-sr-only">Liste</span>, icon: <List className="size-3.5" />, title: "Vue liste" },
              ]}
            />
          </div>

          {q.isLoading ? (
            <GridSkeleton />
          ) : items.length === 0 ? (
            <div className="card">
              <EmptyState icon={<Building2 className="size-5" />} title="Catalogue vide" body="Le serveur MCP n'a renvoyé aucun bien." />
            </div>
          ) : shown.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={<SearchX className="size-5" />}
                title="Aucun bien ne correspond"
                body="Élargissez le budget, changez de quartier ou effacez les filtres."
                action={
                  <Button size="sm" onClick={() => setSp(writeFilters({ ...f, q: "", type: "", quartier: "", budget: null, pieces: null, dispo: "all" }), { replace: true })}>
                    Effacer les filtres
                  </Button>
                }
              />
            </div>
          ) : f.view === "grid" ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <AnimatePresence mode="popLayout" initial={false}>
                {shown.map((b, i) => (
                  <PropertyCard key={b.id} b={b} i={i} />
                ))}
              </AnimatePresence>
            </div>
          ) : (
            <div className="space-y-2">
              <AnimatePresence mode="popLayout" initial={false}>
                {shown.map((b, i) => (
                  <PropertyRow key={b.id} b={b} i={i} />
                ))}
              </AnimatePresence>
            </div>
          )}
        </>
      )}
    </div>
  );
}
