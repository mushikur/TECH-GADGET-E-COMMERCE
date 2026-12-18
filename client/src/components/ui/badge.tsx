import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Badge({ className, tone = "neutral", ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: "neutral" | "primary" | "success" | "warning" | "error" }) {
  const tones = {
    neutral: "bg-background text-muted",
    primary: "bg-accent/35 text-foreground",
    success: "bg-success/10 text-success",
    warning: "bg-warning/10 text-warning",
    error: "bg-error/10 text-error",
  };
  return <span className={cn("inline-flex min-h-6 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", tones[tone], className)} {...props} />;
}

export function DiscountBadge({ percent, className }: { percent: number; className?: string }) {
  return <Badge tone="primary" className={className}>−{Math.round(percent)}%</Badge>;
}

