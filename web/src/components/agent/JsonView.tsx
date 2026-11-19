import { cn } from "@/lib/cn";

/** Paramètres exacts, sans reformulation (ce que l'outil recevra). */
export function JsonView({ value, className }: { value: unknown; className?: string }) {
  return (
    <pre className={cn("scroll-thin overflow-x-auto rounded-lg border border-line bg-warm px-3 py-2.5 font-mono text-[11.5px] leading-relaxed text-ink/85", className)}>
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

export function KeyValues({ data }: { data: Record<string, unknown> }) {
  const entries = Object.entries(data);
  if (!entries.length) return <p className="text-[12.5px] text-slate">Aucun paramètre.</p>;
  return (
    <dl className="divide-y divide-line overflow-hidden rounded-lg border border-line">
      {entries.map(([k, v]) => (
        <div key={k} className="grid grid-cols-[minmax(110px,32%)_1fr] gap-3 bg-paper px-3 py-2">
          <dt className="font-mono text-[11.5px] text-slate">{k}</dt>
          <dd className="min-w-0 font-mono text-[12px] break-words text-ink">{typeof v === "string" ? v : JSON.stringify(v)}</dd>
        </div>
      ))}
    </dl>
  );
}
