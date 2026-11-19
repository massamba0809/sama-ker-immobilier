import { ArrowLeft, BedDouble, Building2, Database, Hash, Info, MapPin, Ruler, Wallet } from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { Link, useParams } from "react-router";
import { Availability } from "@/components/properties/PropertyCard";
import { PropertyCover } from "@/components/properties/PropertyCover";
import { Card, CardHeader } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useAgency, useProperty } from "@/hooks/queries";
import { ApiError } from "@/lib/api";
import { formatFcfa } from "@/lib/format";
import { fadeUp, stagger } from "@/lib/motion";

const Back = () => (
  <Link to="/biens" className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-slate transition-colors hover:text-ink">
    <ArrowLeft className="size-4" /> Catalogue
  </Link>
);

function Fact({ icon, label, value, muted }: { icon: ReactNode; label: string; value: ReactNode; muted?: boolean }) {
  return (
    <motion.div variants={fadeUp} className="flex items-start gap-3 rounded-xl border border-line bg-paper p-3.5">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-warm text-slate">{icon}</span>
      <div className="min-w-0">
        <p className="label-xs">{label}</p>
        <p className={muted ? "mt-0.5 text-[13px] text-mute" : "mt-0.5 text-[14px] font-medium break-words text-ink"}>{value}</p>
      </div>
    </motion.div>
  );
}

function AgencyCard() {
  const a = useAgency();
  return (
    <Card>
      <CardHeader title="Conditions de l'agence" subtitle="Ressource MCP agence://sama-ker-immobilier" icon={<Info className="size-4" />} />
      <div className="px-5 pb-5">
        {a.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-5/6" />
            <Skeleton className="h-3 w-4/6" />
          </div>
        ) : a.isError ? (
          <p className="text-[13px] text-slate">
            Indisponible : {a.error instanceof Error ? a.error.message : "ressource MCP injoignable"}
          </p>
        ) : (
          <div className="space-y-2 text-[13px] leading-relaxed text-ink/85">
            {a.data?.text.split("\n").filter(Boolean).map((line, i) => <p key={i}>{line}</p>)}
          </div>
        )}
      </div>
    </Card>
  );
}

export default function PropertyDetail() {
  const { id = "" } = useParams();
  const q = useProperty(id);

  if (q.isError) {
    const notFound = q.error instanceof ApiError && q.error.status === 404;
    return (
      <div>
        <Back />
        <div className="card">
          {notFound ? (
            <EmptyState
              icon={<Building2 className="size-5" />}
              title={`Bien ${id} introuvable`}
              body={q.error.message}
              action={<Link to="/biens" className="text-[13px] font-medium text-navy hover:underline">Voir le catalogue</Link>}
            />
          ) : (
            <ErrorState error={q.error} onRetry={() => void q.refetch()} />
          )}
        </div>
      </div>
    );
  }

  const b = q.data?.item;
  return (
    <div>
      <Back />
      {!b ? (
        <div className="space-y-4" aria-busy="true">
          <Skeleton className="aspect-[21/8] w-full rounded-2xl" />
          <Skeleton className="h-7 w-72" />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
          </div>
        </div>
      ) : (
        <>
          <motion.div initial={{ opacity: 0, scale: 0.99 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35 }} className="card overflow-hidden">
            <PropertyCover id={b.id} type={b.type} quartier={b.quartier} className="aspect-[16/9] sm:aspect-[21/8]" />
          </motion.div>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[12px] font-medium text-slate">{b.id}</span>
                <Availability ok={b.disponible} />
              </div>
              <h1 className="mt-1 font-display text-[26px] font-semibold tracking-[-0.01em] text-ink sm:text-[30px]">
                {b.type} · {b.quartier}
              </h1>
              <p className="mt-0.5 flex items-center gap-1 text-[13.5px] text-slate">
                <MapPin className="size-4" /> {b.adresse}
              </p>
            </div>
            <p className="font-display text-[26px] font-semibold text-navy tabular">
              {formatFcfa(b.loyer)} <span className="font-sans text-[13px] font-normal text-slate">/ mois</span>
            </p>
          </div>

          <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_380px]">
            <motion.div variants={stagger(0.04)} initial="hidden" animate="show" className="grid content-start gap-3 sm:grid-cols-2">
              <Fact icon={<Hash className="size-4" />} label="Référence" value={b.id} />
              <Fact icon={<Building2 className="size-4" />} label="Type de bien" value={b.type} />
              <Fact icon={<MapPin className="size-4" />} label="Quartier" value={b.quartier} />
              <Fact icon={<Wallet className="size-4" />} label="Loyer mensuel" value={formatFcfa(b.loyer)} />
              <Fact icon={<BedDouble className="size-4" />} label="Pièces" value={`${b.pieces} pièce${b.pieces > 1 ? "s" : ""}`} />
              <Fact icon={<Ruler className="size-4" />} label="Surface" value="Non renseignée au catalogue" muted />
              <motion.p variants={fadeUp} className="flex items-center gap-1.5 text-[12px] text-mute sm:col-span-2">
                <Database className="size-3.5" />
                Données lues par l'outil MCP <code className="font-mono">detail_bien</code>
                {q.data?.source === "mock" ? " (catalogue simulé)" : ""}. Visuel illustratif : le catalogue ne contient pas de photo.
              </motion.p>
            </motion.div>
            <AgencyCard />
          </div>
        </>
      )}
    </div>
  );
}
