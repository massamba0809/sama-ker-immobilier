import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { formatFcfa } from "@/lib/format";
import type { Property } from "@/lib/types";
import { type Availability, type Filters, hasActiveFilters, type SortKey, uniq } from "./filters";

const BUDGETS = [200000, 300000, 400000, 500000, 750000];

function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="label-xs">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="input cursor-pointer pr-8">
        {children}
      </select>
    </label>
  );
}

export function PropertyFilters({ items, f, set }: { items: Property[]; f: Filters; set: (p: Partial<Filters>) => void }) {
  const types = uniq(items.map((b) => b.type));
  const quartiers = uniq(items.map((b) => b.quartier));
  return (
    <div className="card p-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-mute" />
          <input
            value={f.q}
            onChange={(e) => set({ q: e.target.value })}
            placeholder="Référence, quartier, adresse, type…"
            className="input pl-9"
            aria-label="Rechercher dans le catalogue"
          />
        </div>
        <Segmented<Availability>
          size="sm"
          value={f.dispo}
          onChange={(dispo) => set({ dispo })}
          options={[
            { value: "all", label: "Tous" },
            { value: "available", label: "Disponibles" },
            { value: "unavailable", label: "Indisponibles" },
          ]}
        />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Select label="Type" value={f.type} onChange={(type) => set({ type })}>
          <option value="">Tous les types</option>
          {types.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </Select>
        <Select label="Quartier" value={f.quartier} onChange={(quartier) => set({ quartier })}>
          <option value="">Tous les quartiers</option>
          {quartiers.map((q) => (
            <option key={q}>{q}</option>
          ))}
        </Select>
        <Select label="Budget max" value={f.budget == null ? "" : String(f.budget)} onChange={(v) => set({ budget: v ? Number(v) : null })}>
          <option value="">Sans limite</option>
          {BUDGETS.map((b) => (
            <option key={b} value={b}>
              {formatFcfa(b)}
            </option>
          ))}
        </Select>
        <Select label="Pièces min." value={f.pieces == null ? "" : String(f.pieces)} onChange={(v) => set({ pieces: v ? Number(v) : null })}>
          <option value="">Indifférent</option>
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n}+ pièce{n > 1 ? "s" : ""}
            </option>
          ))}
        </Select>
        <Select label="Trier par" value={f.sort} onChange={(v) => set({ sort: v as SortKey })}>
          <option value="loyer-asc">Loyer croissant</option>
          <option value="loyer-desc">Loyer décroissant</option>
          <option value="pieces-desc">Nombre de pièces</option>
          <option value="ref">Référence</option>
        </Select>
      </div>
      {hasActiveFilters(f) && (
        <div className="mt-3 flex justify-end">
          <Button size="sm" variant="ghost" onClick={() => set({ q: "", type: "", quartier: "", budget: null, pieces: null, dispo: "all" })}>
            <X className="size-3.5" /> Effacer les filtres
          </Button>
        </div>
      )}
    </div>
  );
}
