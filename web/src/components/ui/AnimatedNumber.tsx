import { useCountUp } from "@/hooks/useCountUp";
import { formatNumber } from "@/lib/format";

export function AnimatedNumber({ value }: { value: number }) {
  const v = useCountUp(value);
  return <span className="tabular">{formatNumber(v)}</span>;
}
