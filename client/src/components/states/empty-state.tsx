import { PackageOpen } from "lucide-react";
import type { ReactNode } from "react";

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <div className="theme-panel flex min-h-56 flex-col items-center justify-center px-5 py-10 text-center">
    <span className="mb-4 grid size-12 place-items-center rounded-card bg-accent/30 text-primary"><PackageOpen className="size-6" aria-hidden="true" /></span>
    <h3 className="text-lg font-semibold text-foreground">{title}</h3>
    {description ? <p className="mt-1 max-w-sm text-sm leading-6 text-muted">{description}</p> : null}
    {action ? <div className="mt-5">{action}</div> : null}
  </div>;
}

