import { Check, Fingerprint, ScanLine, ShieldAlert } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";

import { cn } from "@/lib/cn";

export type ScannerState = "idle" | "scanning" | "success" | "error";

const labels: Record<ScannerState, string> = {
  idle: "Security link ready",
  scanning: "Verifying encrypted credentials",
  success: "Identity verified",
  error: "Credentials could not be verified",
};

export function SecurityScanner({ state = "idle" }: { state?: ScannerState }) {
  const reducedMotion = useReducedMotion();
  const Icon = state === "success" ? Check : state === "error" ? ShieldAlert : Fingerprint;
  return (
    <div className="relative mx-auto aspect-square w-full max-w-72" role="status" aria-live="polite">
      <div className={cn("absolute inset-0 rounded-full border border-line/80 bg-surface/40", state === "success" && "border-success/50", state === "error" && "border-error/50")} />
      <div className="absolute inset-[12%] rounded-full border border-dashed border-primary/35" />
      <motion.div
        className="absolute inset-[25%] grid place-items-center rounded-full border border-primary/30 bg-primary/8 text-primary shadow-[0_0_70px_color-mix(in_srgb,var(--tc-primary)_20%,transparent)]"
        {...(!reducedMotion && state === "scanning" ? { animate: { scale: [1, 1.06, 1], opacity: [0.8, 1, 0.8] } } : {})}
        transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
      >
        <Icon className={cn("size-14", state === "success" && "text-success", state === "error" && "text-error")} strokeWidth={1.35} aria-hidden="true" />
      </motion.div>
      {state === "scanning" ? <motion.div className="absolute inset-x-[14%] top-1/2 h-px bg-primary shadow-[0_0_18px_var(--tc-primary)]" initial={reducedMotion ? false : { y: -72 }} {...(!reducedMotion ? { animate: { y: 72 } } : {})} transition={{ duration: 1.25, repeat: Infinity, repeatType: "reverse", ease: "easeInOut" }}><ScanLine className="absolute -right-2 -top-2 size-4 text-primary" /></motion.div> : null}
      <span className="absolute inset-x-4 bottom-7 text-center text-xs font-semibold uppercase tracking-[.16em] text-muted">{labels[state]}</span>
    </div>
  );
}
