// Vocabulaire de mouvement commun (150–350 ms). useReducedMotion() est respecté par MotionConfig.
import type { Transition, Variants } from "motion/react";

export const ease = [0.22, 1, 0.36, 1] as const;
export const t = {
  fast: { duration: 0.15, ease } satisfies Transition,
  base: { duration: 0.24, ease } satisfies Transition,
  slow: { duration: 0.35, ease } satisfies Transition,
  spring: { type: "spring", stiffness: 420, damping: 34, mass: 0.8 } satisfies Transition,
};

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: t.base },
};

export const stagger = (delay = 0.04): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: delay, delayChildren: 0.02 } },
});

export const page: Variants = {
  initial: { opacity: 0, y: 6 },
  enter: { opacity: 1, y: 0, transition: { duration: 0.28, ease } },
  exit: { opacity: 0, y: -4, transition: { duration: 0.15, ease } },
};
