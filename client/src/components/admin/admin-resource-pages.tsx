import type { ReactNode } from "react";

import { Card } from "@/components/ui/card";

export function AdminPageHeader({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-[.68rem] font-black uppercase tracking-[.18em] text-primary">{eyebrow}</p><h1 className="type-heading mt-1.5">{title}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{description}</p></div>{action ? <div className="shrink-0">{action}</div> : null}</div>;
}

export function StatCard({ label, value, detail, icon }: { label: string; value: ReactNode; detail?: string; icon: ReactNode }) {
  return <Card className="relative overflow-hidden p-3.5 min-[380px]:p-5"><div className="absolute -right-7 -top-7 size-24 rounded-full bg-accent/25" /><div className="relative flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-[.12em] text-muted">{label}</p><div className="mt-2 truncate text-xl font-black tracking-tight min-[380px]:text-2xl sm:text-3xl">{value}</div>{detail ? <p className="mt-1 text-xs text-muted">{detail}</p> : null}</div><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent/30 text-primary min-[380px]:size-10">{icon}</span></div></Card>;
}

export function AdminTable({ headers, children }: { headers: string[]; children: ReactNode }) {
  return <Card className="overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[46rem] border-collapse text-left text-sm"><thead className="bg-accent/15 text-[.68rem] uppercase tracking-[.12em] text-muted"><tr>{headers.map((header) => <th key={header} className="whitespace-nowrap border-b border-line px-4 py-3.5 font-black">{header}</th>)}</tr></thead><tbody className="divide-y divide-line">{children}</tbody></table></div></Card>;
}

export function AdminToolbar({ children }: { children: ReactNode }) {
  return <Card className="mb-4 flex flex-col gap-3 p-3 sm:flex-row sm:items-end">{children}</Card>;
}

export function Notice({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "error" | "success" }) {
  const className = tone === "error" ? "border-error/25 bg-error/8 text-error" : tone === "success" ? "border-success/25 bg-success/8 text-success" : "border-line bg-accent/12 text-foreground";
  return <p role="status" className={`mb-4 rounded-xl border px-4 py-3 text-sm ${className}`}>{children}</p>;
}
