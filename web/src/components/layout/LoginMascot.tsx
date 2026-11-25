import { motion, useAnimationControls } from "motion/react";
import { useEffect } from "react";

export type MascotMood = "idle" | "covering" | "peeking";

const NAVY = "#101b2d";
const GOLD = "#c6a56b";
const CREAM = "#f6efe2";

// positions (centre de chaque main) : au repos sur les côtés, ou devant les yeux
const EYES = { left: { x: 78, y: 104 }, right: { x: 122, y: 104 } };
const REST = { left: { x: 40, y: 150 }, right: { x: 160, y: 150 } };
const spring = { type: "spring", stiffness: 320, damping: 22, mass: 0.7 } as const;

function Hand({ to, flip }: { to: { x: number; y: number; rotate?: number }; flip?: boolean }) {
  return (
    <motion.g initial={false} animate={{ x: to.x, y: to.y, rotate: to.rotate ?? 0 }} transition={spring}>
      <g transform={flip ? "scale(-1,1)" : undefined}>
        {/* doigts (derrière la paume) */}
        {[-11, 0, 11].map((fx) => (
          <ellipse key={fx} cx={fx} cy={fx === 0 ? -15 : -12} rx="5.5" ry="7" fill={GOLD} stroke={NAVY} strokeWidth="3" />
        ))}
        <ellipse cx="0" cy="0" rx="21" ry="16" fill={GOLD} stroke={NAVY} strokeWidth="3" />
      </g>
    </motion.g>
  );
}

function Eye({ cx, look, blinkKey }: { cx: number; look: number; blinkKey: number }) {
  return (
    <g>
      <circle cx={cx} cy="104" r="11" fill="#fff" stroke={NAVY} strokeWidth="3" />
      <motion.circle cy="105" r="5" fill={NAVY} initial={false} animate={{ cx: cx + look }} transition={{ type: "spring", stiffness: 300, damping: 24 }} />
      {/* paupière : cligne de temps en temps */}
      <motion.rect
        key={blinkKey}
        x={cx - 12}
        y="92"
        width="24"
        height="25"
        fill={CREAM}
        style={{ originY: 0, transformBox: "fill-box" }}
        initial={{ scaleY: 0 }}
        animate={{ scaleY: [0, 1, 0] }}
        transition={{ duration: 0.22, times: [0, 0.5, 1] }}
      />
    </g>
  );
}

/**
 * Mascotte de connexion (une petite maison, « kër ») : regarde la saisie, se cache les yeux quand
 * le conseiller tape son code, jette un œil quand le code est affiché, secoue la tête si le code est refusé.
 * Purement décoratif : aria-hidden.
 */
export function LoginMascot({ mood, length, shakeKey, blinkKey }: { mood: MascotMood; length: number; shakeKey: number; blinkKey: number }) {
  const head = useAnimationControls();
  useEffect(() => {
    if (shakeKey > 0) void head.start({ x: [0, -9, 9, -6, 6, -2, 0], transition: { duration: 0.5 } });
  }, [shakeKey, head]);

  // les pupilles suivent le curseur dans le champ (de gauche à droite)
  const look = Math.max(-5, Math.min(5, -5 + length * 0.7));
  const left = mood === "idle" ? REST.left : EYES.left;
  // en « peeking », la main droite s'écarte un peu : un œil regarde par-dessus
  const right = mood === "idle" ? REST.right : mood === "peeking" ? { x: 134, y: 126, rotate: 28 } : EYES.right;
  const sad = shakeKey > 0 && mood === "idle";

  return (
    <motion.svg viewBox="0 0 200 175" className="mx-auto block h-36 w-auto" aria-hidden animate={head}>
      {/* ombre */}
      <ellipse cx="100" cy="166" rx="62" ry="6" fill={NAVY} opacity="0.08" />
      {/* cheminée */}
      <rect x="128" y="30" width="16" height="30" rx="3" fill={GOLD} stroke={NAVY} strokeWidth="3" />
      {/* toit */}
      <path d="M30 78 L100 26 L170 78" fill={NAVY} stroke={NAVY} strokeWidth="8" strokeLinejoin="round" strokeLinecap="round" />
      {/* corps */}
      <rect x="44" y="68" width="112" height="94" rx="16" fill={CREAM} stroke={NAVY} strokeWidth="3" />
      {/* joues */}
      <ellipse cx="64" cy="124" rx="7" ry="4.5" fill={GOLD} opacity="0.45" />
      <ellipse cx="136" cy="124" rx="7" ry="4.5" fill={GOLD} opacity="0.45" />
      <Eye cx={EYES.left.x} look={look} blinkKey={blinkKey} />
      <Eye cx={EYES.right.x} look={look} blinkKey={blinkKey} />
      {/* bouche : sourire, petit « o » quand il se cache, moue si le code est refusé */}
      <motion.path
        initial={false}
        animate={{
          d:
            mood === "covering"
              ? "M92 132 Q100 140 108 132 Q100 126 92 132"
              : sad
              ? "M88 136 Q100 128 112 136 Q100 130 88 136"
              : "M86 128 Q100 142 114 128 Q100 134 86 128",
        }}
        transition={{ duration: 0.25 }}
        fill={NAVY}
        stroke={NAVY}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* porte */}
      <rect x="90" y="144" width="20" height="18" rx="4" fill={GOLD} stroke={NAVY} strokeWidth="3" />
      <Hand to={left} />
      <Hand to={right} flip />
    </motion.svg>
  );
}
