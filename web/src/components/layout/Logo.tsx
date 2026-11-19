import { cn } from "@/lib/cn";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden>
      <rect width="32" height="32" rx="9" fill="#17263B" />
      <rect x="0.5" y="0.5" width="31" height="31" rx="8.5" fill="none" stroke="#C6A56B" strokeOpacity="0.35" />
      <path d="M8.5 16.2 16 9.3l7.5 6.9V23a1 1 0 0 1-1 1h-4v-4.6h-5V24h-4a1 1 0 0 1-1-1z" fill="none" stroke="#C6A56B" strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="16" cy="15.6" r="1.4" fill="#159B72" />
    </svg>
  );
}
