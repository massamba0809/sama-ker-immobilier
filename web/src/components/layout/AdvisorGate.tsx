import { useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, KeyRound, ShieldCheck } from "lucide-react";
import { motion, useAnimationControls } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { useHealth, useMe } from "@/hooks/queries";
import { ApiError, apiToken } from "@/lib/api";
import { LogoMark } from "./Logo";
import { LoginMascot, type MascotMood } from "./LoginMascot";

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
  const [focused, setFocused] = useState(false);
  const [show, setShow] = useState(false);
  const [fails, setFails] = useState(0);
  const [blink, setBlink] = useState(0);
  const field = useAnimationControls();
  const input = useRef<HTMLInputElement>(null);
  const mood: MascotMood = focused ? (show ? "peeking" : "covering") : "idle";

  // clignement des yeux de temps en temps
  useEffect(() => {
    const id = window.setInterval(() => setBlink((b) => b + 1), 3800);
    return () => window.clearInterval(id);
  }, []);

  const submit = async () => {
    if (!code.trim()) return;
    setBusy(true);
    apiToken.set(code.trim());
    await qc.invalidateQueries();
    // si le code est bon, cet écran disparaît ; sinon la mascotte secoue la tête
    setBusy(false);
    input.current?.blur(); // la mascotte baisse les mains pour secouer la tête ; elle se recache au prochain clic
    setFails((n) => n + 1);
    void field.start({
      x: [0, -8, 8, -5, 5, 0],
      transition: { duration: 0.4 },
    });
  };
  return (
    <div className="grid min-h-dvh place-items-center bg-warm px-4 py-8">
      <div className="card grid w-full max-w-3xl overflow-hidden md:grid-cols-[1fr_1fr]">
        {/* le personnage, à côté du formulaire : il se cache les yeux pendant la saisie du code */}
        <div className="flex items-end justify-center bg-gold-soft px-6 pt-6 md:pt-10">
          <LoginMascot mood={mood} length={code.length} shakeKey={fails} blinkKey={blink} className="h-48 w-auto md:h-80" />
        </div>
        <div className="flex flex-col justify-center p-6 md:p-8">
          <div className="flex items-center gap-2">
            <LogoMark className="size-8" />
            <span className="font-display text-[17px] font-semibold">Sama Kër</span>
          </div>
          <h1 className="mt-6 text-[18px] font-semibold text-ink">Connexion conseiller</h1>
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
            <motion.div className="relative" animate={field}>
              <KeyRound className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-mute" />
              <input
                ref={input}
                type={show ? "text" : "password"}
                autoComplete="off"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                placeholder="Code conseiller"
                className="input w-full pr-10 pl-9 font-mono"
                aria-label="Code conseiller"
              />
              <button
                type="button"
                // garde le focus dans le champ : la mascotte reste « en train de regarder entre ses doigts »
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setShow((v) => !v)}
                className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-mute hover:bg-soft/70 hover:text-ink"
                aria-label={show ? "Masquer le code" : "Afficher le code"}
                aria-pressed={show}
              >
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </motion.div>
            {(fails > 0 || retried) && !busy && <p className="text-[12.5px] text-danger">Code invalide.</p>}
            <Button type="submit" variant="primary" loading={busy} className="w-full justify-center">
              <ShieldCheck className="size-4" /> Se connecter
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
