import { BedDouble, MapPin, Ruler } from "lucide-react";
import { motion } from "motion/react";
import { Link } from "react-router";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";
import { formatFcfa } from "@/lib/format";
import { t } from "@/lib/motion";
import type { Property } from "@/lib/types";
import { PropertyCover } from "./PropertyCover";

export const Availability = ({ ok }: { ok: boolean }) => (
  <Badge tone={ok ? "success" : "neutral"} dot>
    {ok ? "Disponible" : "Indisponible"}
  </Badge>
);

const Meta = ({ b }: { b: Property }) => (
  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-slate">
    <span className="inline-flex items-center gap-1">
      <BedDouble className="size-3.5" /> {b.pieces} pièce{b.pieces > 1 ? "s" : ""}
    </span>
    <span className="inline-flex items-center gap-1 text-mute" title="La surface ne figure pas dans le catalogue">
      <Ruler className="size-3.5" /> Surface non renseignée
    </span>
  </div>
);

const motionProps = (i: number) => ({
  layout: true,
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: { ...t.base, delay: Math.min(i, 12) * 0.03 } },
  exit: { opacity: 0, scale: 0.97, transition: t.fast },
});

export function PropertyCard({ b, i }: { b: Property; i: number }) {
  return (
    <motion.div {...motionProps(i)}>
      <Link to={`/biens/${b.id}`} className={cn("card card-hover group block overflow-hidden", !b.disponible && "opacity-80")}>
        <PropertyCover id={b.id} type={b.type} quartier={b.quartier} className="aspect-[16/9]" />
        <div className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11.5px] font-medium text-slate">{b.id}</span>
            <Availability ok={b.disponible} />
          </div>
          <h3 className="mt-1.5 text-[15px] font-semibold tracking-tight text-ink">
            {b.type} · {b.quartier}
          </h3>
          <p className="mt-0.5 flex items-center gap-1 truncate text-[12.5px] text-slate">
            <MapPin className="size-3.5 shrink-0" /> <span className="truncate">{b.adresse}</span>
          </p>
          <div className="mt-3 flex items-end justify-between gap-2 border-t border-line pt-3">
            <Meta b={b} />
          </div>
          <p className="mt-2 font-display text-[19px] font-semibold text-navy tabular">
            {formatFcfa(b.loyer)} <span className="font-sans text-[12px] font-normal text-slate">/ mois</span>
          </p>
        </div>
      </Link>
    </motion.div>
  );
}

export function PropertyRow({ b, i }: { b: Property; i: number }) {
  return (
    <motion.div {...motionProps(i)}>
      <Link to={`/biens/${b.id}`} className="card card-hover flex items-center gap-4 overflow-hidden p-2.5 pr-4">
        <PropertyCover id={b.id} type={b.type} quartier={b.quartier} caption={false} className="h-16 w-24 shrink-0 rounded-lg sm:h-[72px] sm:w-32" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11.5px] text-slate">{b.id}</span>
            <span className="sm:hidden">
              <Availability ok={b.disponible} />
            </span>
          </div>
          <p className="truncate text-[14px] font-semibold text-ink">
            {b.type} · {b.quartier}
          </p>
          <p className="truncate text-[12.5px] text-slate">{b.adresse}</p>
          <div className="mt-1 sm:hidden">
            <span className="text-[13px] font-semibold text-navy tabular">{formatFcfa(b.loyer)}</span>
            <span className="text-[12px] text-slate"> · {b.pieces} p.</span>
          </div>
        </div>
        <div className="hidden w-44 md:block">
          <Meta b={b} />
        </div>
        <div className="hidden sm:block">
          <Availability ok={b.disponible} />
        </div>
        <p className="hidden w-36 text-right text-[14px] font-semibold text-navy tabular sm:block">{formatFcfa(b.loyer)}</p>
      </Link>
    </motion.div>
  );
}
