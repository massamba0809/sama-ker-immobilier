import { useQueryClient } from "@tanstack/react-query";
import { KeyRound, ShieldCheck } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { useHealth, useMe } from "@/hooks/queries";
import { ApiError, apiToken } from "@/lib/api";
import { LogoMark } from "./Logo";

/** Déconnexion : oublie le code de l'onglet et recharge toutes les données. */
export function useSignOut() {
  const qc = useQueryClient();
  return () => {
    apiToken.set("");
    qc.clear();
  };
}

/**
 * Si l'API exige un code conseiller (SAMA_ADVISOR_TOKENS), l'interface demande ce code avant tout.
 * L'identité est établie par l'API à partir du code : l'interface n'envoie jamais de nom.
 */
export function AdvisorGate({ children }: { children: ReactNode }) {
  const health = useHealth();
  const me = useMe();
  const unauthorized = me.error instanceof ApiError && me.error.isUnauthorized;
  if (!health.data?.advisors_enabled || !unauthorized) return <>{children}</>;
  return <SignIn retried={Boolean(apiToken.get())} />;
}

function SignIn({ retried }: { retried: boolean }) {
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!code.trim()) return;
    setBusy(true);
    apiToken.set(code.trim());
    await qc.invalidateQueries();
    setBusy(false);
  };
  return (
    <div className="grid min-h-dvh place-items-center bg-warm px-4">
      <div className="card w-full max-w-sm p-6">
        <div className="flex items-center gap-2">
          <LogoMark className="size-8" />
          <span className="font-display text-[17px] font-semibold">Sama Kër</span>
        </div>
        <h1 className="mt-5 text-[16px] font-semibold text-ink">Connexion conseiller</h1>
        <p className="mt-1 text-[12.5px] leading-relaxed text-slate">
          Saisissez votre code personnel. Vous ne pourrez valider que les actions qui vous sont attribuées et celles de la file commune.
        </p>
        <form
          className="mt-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="relative">
            <KeyRound className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-mute" />
            <input
              type="password"
              autoComplete="off"
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Code conseiller"
              className="input w-full pl-9 font-mono"
              aria-label="Code conseiller"
            />
          </div>
          {retried && !busy && <p className="text-[12.5px] text-danger">Code invalide.</p>}
          <Button type="submit" variant="primary" loading={busy} className="w-full justify-center">
            <ShieldCheck className="size-4" /> Se connecter
          </Button>
        </form>
      </div>
    </div>
  );
}
