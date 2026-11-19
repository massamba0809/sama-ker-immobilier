import { Lock, ServerCog, ShieldCheck, Terminal, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { IntegrationsPanel } from "@/components/settings/IntegrationsPanel";
import { TokenField } from "@/components/settings/TokenField";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { useHealth } from "@/hooks/queries";
import { formatDateTime } from "@/lib/format";

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 text-[13px]">
      <span className="text-slate">{label}</span>
      <span className="min-w-0 text-right font-medium break-words text-ink">{children}</span>
    </div>
  );
}

function Cmd({ children }: { children: string }) {
  return <pre className="scroll-thin overflow-x-auto rounded-lg bg-navy px-3 py-2.5 font-mono text-[12px] text-white/90">{children}</pre>;
}

const MODE_LABEL = { mock: "Tout simulé", hybrid: "Catalogue simulé + Google réel", integrated: "Tout réel (MCP + Google)" };

export default function Settings() {
  const h = useHealth();
  return (
    <div>
      <PageHeader eyebrow="Configuration" title="Paramètres" subtitle="État réel des intégrations, accès à l'API et garde-fous de sécurité." />
      <div className="grid gap-5 lg:grid-cols-[1fr_400px]">
        <div className="space-y-5">
          <IntegrationsPanel />
          <Card>
            <CardHeader title="Démarrage" icon={<Terminal className="size-4" />} subtitle="Deux processus : l'API de supervision et l'interface." />
            <div className="space-y-3 px-5 pb-5">
              <p className="label-xs">1 · API (depuis la racine du dépôt)</p>
              <Cmd>{"cd agent && python -m api        # http://127.0.0.1:8765"}</Cmd>
              <p className="label-xs pt-1">2 · Interface</p>
              <Cmd>{"cd web && npm install && npm run dev   # http://127.0.0.1:5173"}</Cmd>
              <div className="mt-2 flex gap-2.5 rounded-lg border border-amber/25 bg-amber-soft px-3 py-2.5 text-[12.5px] leading-relaxed text-[#9a5a12]">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                <span>
                  Ne lancez pas en même temps la boucle du terminal (<code className="font-mono">python -m sama_agent.cli inbox --watch</code>) et l'API : les deux reprendraient les mêmes
                  checkpoints (<code className="font-mono">agent/data/state.db</code>). Utilisez l'un ou l'autre.
                </span>
              </div>
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Agent" icon={<ServerCog className="size-4" />} />
            <div className="divide-y divide-line px-5 pb-3">
              {!h.data ? (
                h.isError ? (
                  <p className="py-3 text-[13px] text-danger">API de supervision injoignable.</p>
                ) : (
                  <div className="space-y-2 py-3">
                    <Skeleton className="h-3.5 w-full" />
                    <Skeleton className="h-3.5 w-4/5" />
                  </div>
                )
              ) : (
                <>
                  <Line label="État">
                    <Badge tone={h.data.ok ? "success" : "danger"} dot>
                      {h.data.ok ? "Démarré" : "Arrêté"}
                    </Badge>
                  </Line>
                  <Line label="Mode des outils">
                    {MODE_LABEL[h.data.tools_mode]} <span className="font-mono text-[11.5px] text-slate">({h.data.tools_mode})</span>
                  </Line>
                  <Line label="Fuseau horaire">{h.data.timezone}</Line>
                  <Line label="Démarrée le">{formatDateTime(h.data.started_at)}</Line>
                  <Line label="Jeton d'accès">{h.data.auth_required ? "Exigé" : "Non exigé (local)"}</Line>
                  {h.data.startup_error && <p className="py-2 text-[12.5px] break-words text-danger">{h.data.startup_error}</p>}
                </>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Accès à l'API" icon={<Lock className="size-4" />} />
            <div className="px-5 pb-5">
              <TokenField required={!!h.data?.auth_required} />
            </div>
          </Card>

          <Card>
            <CardHeader title="Sécurité" icon={<ShieldCheck className="size-4" />} />
            <ul className="space-y-2.5 px-5 pb-5 text-[12.5px] leading-relaxed text-slate">
              <li>Les secrets (clé Gemini, identifiants et jetons OAuth Google) restent dans le serveur ; l'interface ne les reçoit jamais.</li>
              <li>
                Aucun email n'est envoyé et aucune visite n'est créée, déplacée ou annulée sans votre approbation : la décision reprend le checkpoint LangGraph du fil, et l'accord
                est lié à l'empreinte exacte de l'action affichée.
              </li>
              <li>Une action n'est affichée comme réussie que lorsque l'outil a renvoyé son identifiant de confirmation.</li>
              <li>L'API écoute uniquement sur 127.0.0.1 par défaut ; l'interface passe par le proxy de Vite.</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
