import { useQueryClient } from "@tanstack/react-query";
import { Check, KeyRound } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { apiToken } from "@/lib/api";

/** Jeton d'accès à l'API (seulement si SAMA_API_TOKEN est défini côté serveur). Gardé pour la session de l'onglet. */
export function TokenField({ required }: { required: boolean }) {
  const qc = useQueryClient();
  const [value, setValue] = useState(apiToken.get);
  const [saved, setSaved] = useState(false);
  const save = () => {
    apiToken.set(value.trim());
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
    void qc.invalidateQueries();
  };
  return (
    <div>
      <p className="text-[12.5px] leading-relaxed text-slate">
        {required
          ? "L'API exige un jeton (variable SAMA_API_TOKEN côté serveur). Saisissez-le ici : il reste dans cet onglet (sessionStorage) et n'est envoyé qu'à l'API locale."
          : "Aucun jeton n'est exigé : l'API n'écoute que sur 127.0.0.1. Définissez SAMA_API_TOKEN avant de lancer l'API pour en exiger un."}
      </p>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="relative flex-1">
          <KeyRound className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-mute" />
          <input type="password" autoComplete="off" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Jeton d'accès" className="input pl-9 font-mono" aria-label="Jeton d'accès à l'API" />
        </div>
        <Button type="submit" variant="primary">
          {saved ? <Check className="size-4" /> : null}
          {saved ? "Enregistré" : "Enregistrer"}
        </Button>
      </form>
    </div>
  );
}
