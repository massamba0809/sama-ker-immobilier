import { motion, useAnimationControls } from "motion/react";
import { useEffect } from "react";

export type MascotMood = "idle" | "covering" | "peeking";

const NAVY = "#101b2d";
const GOLD = "#c6a56b";
const SKIN = "#a8714a";
const SKIN_SHADE = "#8c5a38";
const LINE = "#5a3621";
const HAIR = "#1d1511";

const spring = {
  type: "spring",
  stiffness: 260,
  damping: 24,
  mass: 0.8,
} as const;
const smooth = { duration: 0.28, ease: [0.22, 1, 0.36, 1] } as const;

type Pose = { x: number; y: number; rotate: number; elbow: [number, number] };

// Main GAUCHE de l'image (la main droite est son miroir autour de x = 130).
const LEFT: Record<MascotMood, Pose> = {
  idle: { x: 94, y: 266, rotate: 78, elbow: [40, 272] }, // posée sur le bureau
  covering: { x: 112, y: 108, rotate: 10, elbow: [40, 196] }, // devant l'œil
  peeking: { x: 112, y: 108, rotate: 10, elbow: [40, 196] },
};
const RIGHT: Record<MascotMood, Pose> = {
  idle: mirror(LEFT.idle),
  covering: mirror(LEFT.covering),
  // la main s'écarte vers la joue : l'œil regarde par-dessus
  peeking: { x: 166, y: 150, rotate: -38, elbow: [222, 214] },
};

function mirror(p: Pose): Pose {
  return {
    x: 260 - p.x,
    y: p.y,
    rotate: -p.rotate,
    elbow: [260 - p.elbow[0], p.elbow[1]],
  };
}

/** Poignet : bas de la paume, une fois la main tournée. */
function wrist(p: Pose): [number, number] {
  const r = (p.rotate * Math.PI) / 180;
  return [p.x - 20 * Math.sin(r), p.y + 20 * Math.cos(r)];
}

function Arm({ pose, shoulder }: { pose: Pose; shoulder: [number, number] }) {
  const [wx, wy] = wrist(pose);
  const d = `M${shoulder[0]} ${shoulder[1]} Q${pose.elbow[0]} ${pose.elbow[1]} ${wx.toFixed(1)} ${wy.toFixed(1)}`;
  return (
    <>
      <motion.path initial={false} animate={{ d }} transition={spring} fill="none" stroke={NAVY} strokeWidth="26" strokeLinecap="round" />
      {/* manchette de chemise */}
      <motion.circle initial={false} animate={{ cx: wx, cy: wy }} transition={spring} r="11" fill="#fff" stroke={NAVY} strokeWidth="2.5" />
    </>
  );
}

/** Main ouverte, paume vers nous : quatre doigts + pouce côté intérieur. */
function Hand({ pose, mirrored }: { pose: Pose; mirrored?: boolean }) {
  const fingers = [
    { x: -13, h: 17 },
    { x: -6, h: 21 },
    { x: 1, h: 20 },
    { x: 8, h: 16 },
  ];
  return (
    <motion.g initial={false} animate={{ x: pose.x, y: pose.y, rotate: pose.rotate }} transition={spring}>
      <g transform={`scale(${mirrored ? -1.2 : 1.2},1.2)`}>
        {fingers.map((f) => (
          <rect key={f.x} x={f.x} y={-7 - f.h} width="7" height={f.h + 6} rx="3.5" fill={SKIN} stroke={LINE} strokeWidth="2.2" />
        ))}
        <ellipse cx="15" cy="3" rx="4.6" ry="10" transform="rotate(38 15 3)" fill={SKIN} stroke={LINE} strokeWidth="2.2" />
        <rect x="-14" y="-10" width="28" height="27" rx="11" fill={SKIN} stroke={LINE} strokeWidth="2.2" />
        {/* plis de la paume */}
        <path d="M-7 4 Q0 8 7 3" fill="none" stroke={SKIN_SHADE} strokeWidth="1.6" strokeLinecap="round" />
      </g>
    </motion.g>
  );
}

function Eye({ cx, look, blinkKey }: { cx: number; look: number; blinkKey: number }) {
  return (
    <g>
      <ellipse cx={cx} cy="113" rx="9.5" ry="7.5" fill="#fff" />
      <motion.circle cy="113.5" r="4.4" fill={HAIR} initial={false} animate={{ cx: cx + look }} transition={{ type: "spring", stiffness: 300, damping: 24 }} />
      <motion.rect
        key={blinkKey}
        x={cx - 11}
        y="104"
        width="22"
        height="18"
        fill={SKIN}
        style={{ originY: 0, transformBox: "fill-box" }}
        initial={{ scaleY: 0 }}
        animate={{ scaleY: [0, 1, 0] }}
        transition={{ duration: 0.22, times: [0, 0.5, 1] }}
      />
    </g>
  );
}

const MOUTH = {
  smile: "M116 146 Q130 158 144 146 Q130 151 116 146",
  oh: "M124 148 Q130 156 136 148 Q130 142 124 148",
  smirk: "M118 149 Q133 156 145 144 Q133 151 118 149",
  sad: "M116 153 Q130 142 144 153 Q130 148 116 153",
};
const BROWS = {
  normal: ["M101 97 Q112 91 123 97", "M137 97 Q148 91 159 97"],
  raised: ["M101 92 Q112 84 123 92", "M137 92 Q148 84 159 92"],
  sad: ["M101 97 Q112 94 123 91", "M137 91 Q148 94 159 97"],
};

/**
 * Personnage de connexion (un conseiller) : suit la saisie des yeux, se cache les yeux avec ses mains
 * pendant la saisie du code, écarte une main pour regarder quand le code est affiché, secoue la tête
 * si le code est refusé. Purement décoratif : aria-hidden.
 */
export function LoginMascot({
  mood,
  length,
  shakeKey,
  blinkKey,
  className,
}: {
  mood: MascotMood;
  length: number;
  shakeKey: number;
  blinkKey: number;
  className?: string;
}) {
  const head = useAnimationControls();
  useEffect(() => {
    if (shakeKey > 0)
      void head.start({
        x: [0, -8, 8, -5, 5, -2, 0],
        transition: { duration: 0.55 },
      });
  }, [shakeKey, head]);

  const look = Math.max(-3.5, Math.min(3.5, -3.5 + length * 0.5));
  const sad = shakeKey > 0 && mood === "idle";
  const mouth = mood === "covering" ? MOUTH.oh : mood === "peeking" ? MOUTH.smirk : sad ? MOUTH.sad : MOUTH.smile;
  const brows = mood === "peeking" ? BROWS.raised : sad ? BROWS.sad : BROWS.normal;

  return (
    <svg viewBox="0 0 260 300" className={className} aria-hidden>
      <circle cx="130" cy="150" r="118" fill="#fff" opacity="0.55" />
      {/* buste : veste, chemise, cravate */}
      <path d="M44 300 L44 258 Q44 206 96 196 L164 196 Q216 206 216 258 L216 300 Z" fill={NAVY} />
      <path d="M106 196 L130 236 L154 196 Z" fill="#fff" />
      <path d="M125 204 L135 204 L139 236 L130 246 L121 236 Z" fill={GOLD} />
      <rect x="113" y="160" width="34" height="40" rx="6" fill={SKIN_SHADE} />

      <motion.g animate={head}>
        <ellipse cx="84" cy="118" rx="8" ry="12" fill={SKIN} stroke={LINE} strokeWidth="2.2" />
        <ellipse cx="176" cy="118" rx="8" ry="12" fill={SKIN} stroke={LINE} strokeWidth="2.2" />
        <ellipse cx="130" cy="114" rx="46" ry="53" fill={SKIN} stroke={LINE} strokeWidth="2.2" />
        {/* cheveux courts */}
        <path d="M84 110 Q80 56 130 56 Q182 56 176 110 Q170 80 150 76 Q130 88 106 78 Q90 84 84 110 Z" fill={HAIR} />
        {[0, 1].map((i) => (
          <motion.path key={i} initial={false} animate={{ d: brows[i] }} transition={smooth} fill="none" stroke={HAIR} strokeWidth="4" strokeLinecap="round" />
        ))}
        <Eye cx={112} look={look} blinkKey={blinkKey} />
        <Eye cx={148} look={look} blinkKey={blinkKey} />
        <path d="M131 118 Q125 132 133 134" fill="none" stroke={LINE} strokeWidth="2.2" strokeLinecap="round" />
        <motion.path initial={false} animate={{ d: mouth }} transition={smooth} fill="#5b2a1a" stroke="#5b2a1a" strokeWidth="2.5" strokeLinejoin="round" />
      </motion.g>

      {/* bureau */}
      <rect x="8" y="268" width="244" height="32" rx="8" fill="#e4d6bd" />
      <rect x="8" y="268" width="244" height="5" rx="2.5" fill="#d3c29f" />

      <Arm pose={LEFT[mood]} shoulder={[78, 222]} />
      <Arm pose={RIGHT[mood]} shoulder={[182, 222]} />
      <Hand pose={LEFT[mood]} />
      <Hand pose={RIGHT[mood]} mirrored />
    </svg>
  );
}
