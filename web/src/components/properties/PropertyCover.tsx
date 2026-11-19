import { useId } from "react";
import { cn } from "@/lib/cn";

// Illustration générée (déterministe) : le catalogue ne contient aucune photo.
const TINTS = [
  { sky: "#EEF1F5", ground: "#E4E0D6", accent: "#C6A56B" },
  { sky: "#F3EEE6", ground: "#E6DFD2", accent: "#B98F52" },
  { sky: "#E9F0EE", ground: "#DCE3DE", accent: "#159B72" },
  { sky: "#EDEEF4", ground: "#E1E2EA", accent: "#3A6EA5" },
  { sky: "#F4EFEA", ground: "#E9E1D8", accent: "#C97A1E" },
  { sky: "#EEF0EA", ground: "#E2E4DA", accent: "#8A9A5B" },
];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

const NAVY = "#17263B";
const NAVY2 = "#1F3149";

function Windows({ x, y, cols, rows, w, h, gx, gy, seed, lit }: { x: number; y: number; cols: number; rows: number; w: number; h: number; gx: number; gy: number; seed: number; lit: string }) {
  const out = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const on = (seed >> ((r * cols + c) % 24)) & 1;
      out.push(<rect key={`${r}-${c}`} x={x + c * (w + gx)} y={y + r * (h + gy)} width={w} height={h} rx={1} fill={on ? lit : "#2B3D57"} opacity={on ? 0.85 : 1} />);
    }
  return <>{out}</>;
}

function Building({ type, seed, accent }: { type: string; seed: number; accent: string }) {
  const t = type.toLowerCase();
  if (t.includes("studio"))
    return (
      <g>
        <rect x="150" y="78" width="100" height="92" rx="3" fill={NAVY} />
        <rect x="150" y="72" width="100" height="8" rx="2" fill={NAVY2} />
        <rect x="164" y="94" width="72" height="40" rx="2" fill={accent} opacity="0.75" />
        <line x1="200" y1="94" x2="200" y2="134" stroke={NAVY} strokeWidth="2" />
        <rect x="186" y="144" width="28" height="26" rx="1.5" fill={NAVY2} />
        <rect x="108" y="118" width="38" height="52" rx="2" fill={NAVY2} opacity="0.55" />
        <rect x="254" y="104" width="44" height="66" rx="2" fill={NAVY2} opacity="0.4" />
      </g>
    );
  if (t.includes("villa"))
    return (
      <g>
        <rect x="96" y="104" width="208" height="66" rx="3" fill={NAVY} />
        <rect x="88" y="98" width="140" height="8" rx="2" fill={NAVY2} />
        <rect x="210" y="84" width="102" height="8" rx="2" fill={NAVY2} />
        <rect x="226" y="92" width="78" height="14" fill={NAVY} />
        <rect x="110" y="118" width="54" height="30" rx="2" fill={accent} opacity="0.7" />
        <rect x="176" y="118" width="36" height="52" rx="1.5" fill={NAVY2} />
        <rect x="228" y="112" width="62" height="34" rx="2" fill={accent} opacity="0.55" />
        <rect x="60" y="172" width="140" height="6" rx="3" fill="#7FB8C9" opacity="0.6" />
        <path d="M330 170 C 332 140 334 120 338 104" stroke={NAVY2} strokeWidth="3" fill="none" />
        <path d="M338 104 q -18 -4 -26 8 M338 104 q 16 -8 26 2 M338 104 q -6 -16 -20 -18 M338 104 q 8 -16 22 -14" stroke={accent} strokeWidth="3" fill="none" strokeLinecap="round" />
      </g>
    );
  if (t.includes("maison"))
    return (
      <g>
        <path d="M120 112 L200 62 L280 112 Z" fill={NAVY2} />
        <rect x="132" y="110" width="136" height="60" rx="2" fill={NAVY} />
        <rect x="148" y="124" width="34" height="24" rx="1.5" fill={accent} opacity="0.75" />
        <rect x="218" y="124" width="34" height="24" rx="1.5" fill={accent} opacity="0.5" />
        <rect x="188" y="134" width="24" height="36" rx="1.5" fill={NAVY2} />
        <rect x="244" y="72" width="12" height="26" fill={NAVY2} />
        <circle cx="100" cy="150" r="16" fill="#8A9A5B" opacity="0.45" />
        <rect x="98" y="150" width="4" height="20" fill={NAVY2} opacity="0.6" />
      </g>
    );
  // Appartement
  const floors = 4 + (seed % 3);
  const top = 170 - floors * 20 - 8;
  return (
    <g>
      <rect x="92" y={top + 30} width="56" height={170 - top - 30} rx="2" fill={NAVY2} opacity="0.5" />
      <rect x="150" y={top} width="100" height={170 - top} rx="3" fill={NAVY} />
      <rect x="146" y={top - 6} width="108" height="8" rx="2" fill={NAVY2} />
      <Windows x={162} y={top + 10} cols={4} rows={floors} w={14} h={11} gx={8} gy={9} seed={seed} lit={accent} />
      <rect x="252" y={top + 44} width="52" height={170 - top - 44} rx="2" fill={NAVY2} opacity="0.4" />
    </g>
  );
}

export function PropertyCover({ id, type, quartier, className, caption = true }: { id: string; type: string; quartier: string; className?: string; caption?: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const tint = TINTS[hash(quartier) % TINTS.length]!;
  const seed = hash(id);
  return (
    <div className={cn("relative overflow-hidden bg-warm", className)}>
      <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full" role="img" aria-label={`Illustration : ${type} à ${quartier}`}>
        <defs>
          <linearGradient id={`sky${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={tint.sky} />
            <stop offset="1" stopColor="#FBFAF7" />
          </linearGradient>
        </defs>
        <rect width="400" height="200" fill={`url(#sky${uid})`} />
        <circle cx={300 + (seed % 60)} cy={52 + (seed % 20)} r="22" fill={tint.accent} opacity="0.18" />
        <path d="M0 150 Q 100 136 200 146 T 400 140 V200 H0Z" fill={tint.ground} opacity="0.6" />
        <Building type={type} seed={seed} accent={tint.accent} />
        <rect x="0" y="170" width="400" height="30" fill={tint.ground} />
        <line x1="0" y1="170" x2="400" y2="170" stroke={NAVY} strokeOpacity="0.12" />
      </svg>
      {caption && (
        <span className="absolute right-2 bottom-1.5 rounded bg-paper/80 px-1.5 py-0.5 text-[9.5px] font-medium text-slate backdrop-blur-sm">
          Visuel illustratif — pas de photo au catalogue
        </span>
      )}
    </div>
  );
}
