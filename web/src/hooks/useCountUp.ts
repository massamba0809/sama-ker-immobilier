import { animate, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

/** Progression numérique douce vers `value` (désactivée si prefers-reduced-motion). */
export function useCountUp(value: number | null | undefined, duration = 0.9) {
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState(value ?? 0);
  const from = useRef(0);
  useEffect(() => {
    if (value == null) return;
    if (reduce) {
      setDisplay(value);
      return;
    }
    const controls = animate(from.current, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setDisplay(Math.round(v)),
    });
    from.current = value;
    return () => controls.stop();
  }, [value, duration, reduce]);
  return display;
}
