import { cn } from "@/lib/cn";

export function PriceDisplay({ amount, originalAmount, currency = "BDT", locale = "en-BD", className }: { amount: number; originalAmount?: number | undefined; currency?: string; locale?: string; className?: string }) {
  const formatter = new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 });
  return <div className={cn("flex flex-wrap items-baseline gap-x-2 gap-y-0.5", className)}>
    <span className="type-price text-foreground">{formatter.format(amount)}</span>
    {originalAmount && originalAmount > amount ? <del className="text-sm text-muted">{formatter.format(originalAmount)}</del> : null}
  </div>;
}

