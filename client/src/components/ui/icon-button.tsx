import type { ButtonHTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/cn";

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  children: ReactNode;
  tone?: "surface" | "ghost";
}

export function IconButton({ label, children, tone = "surface", className, type = "button", ...props }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      className={cn(
        "button-shape inline-grid size-11 shrink-0 place-items-center text-foreground transition-colors duration-(--tc-duration-fast) hover:text-primary disabled:opacity-50",
        tone === "surface" ? "border border-line bg-surface hover:border-primary/40" : "hover:bg-accent/25",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

