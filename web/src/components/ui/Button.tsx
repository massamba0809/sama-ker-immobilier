import { motion, type HTMLMotionProps } from "motion/react";
import { forwardRef } from "react";
import { cn } from "@/lib/cn";
import { Spinner } from "./Spinner";

type Variant = "primary" | "success" | "danger" | "outline" | "ghost" | "gold";
type Size = "sm" | "md" | "lg" | "icon";

const variants: Record<Variant, string> = {
  primary: "bg-navy text-white hover:bg-midnight-2 shadow-[0_1px_0_rgb(255_255_255/0.08)_inset]",
  success: "bg-emerald text-white hover:bg-[#12865f]",
  danger: "bg-paper text-danger border border-danger/30 hover:bg-danger-soft hover:border-danger/50",
  outline: "bg-paper text-ink border border-line hover:border-[#cfccc4] hover:bg-warm",
  ghost: "text-slate hover:text-ink hover:bg-soft/70",
  gold: "bg-gold text-navy hover:bg-[#d2b47e]",
};
const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] gap-1.5 rounded-lg",
  md: "h-9 px-3.5 text-sm gap-2 rounded-lg",
  lg: "h-11 px-5 text-[15px] gap-2 rounded-xl",
  icon: "h-9 w-9 rounded-lg justify-center",
};

export interface ButtonProps extends HTMLMotionProps<"button"> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "outline", size = "md", loading, disabled, className, children, ...rest },
  ref,
) {
  const off = disabled || loading;
  return (
    <motion.button
      ref={ref}
      whileTap={off ? undefined : { scale: 0.97 }}
      transition={{ duration: 0.12 }}
      disabled={off}
      className={cn(
        "inline-flex select-none items-center font-medium whitespace-nowrap transition-colors duration-150",
        "disabled:cursor-not-allowed disabled:opacity-55",
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {loading && <Spinner className="size-3.5" />}
      {children as React.ReactNode}
    </motion.button>
  );
});
