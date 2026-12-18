import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import * as RadioPrimitive from "@radix-ui/react-radio-group";
import { Check, ChevronDown } from "lucide-react";
import { forwardRef, useId, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

import { cn } from "@/lib/cn";

interface FieldProps { label: string; hint?: string | undefined; error?: string | undefined; }

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & FieldProps>(function Input({ label, hint, error, id, className, ...props }, ref) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  return <label className="grid gap-1.5 text-sm font-medium text-foreground" htmlFor={fieldId}>
    {label}
    <input ref={ref} id={fieldId} aria-invalid={Boolean(error)} aria-describedby={error || hint ? `${fieldId}-help` : undefined} className={cn("theme-control min-h-11 w-full min-w-0 px-3.5 font-normal placeholder:text-muted/70", className)} {...props} />
    {error || hint ? <span id={`${fieldId}-help`} className={cn("text-xs font-normal", error ? "text-error" : "text-muted")}>{error || hint}</span> : null}
  </label>;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & FieldProps>(function Select({ label, hint, error, id, className, children, ...props }, ref) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  return <label className="grid gap-1.5 text-sm font-medium text-foreground" htmlFor={fieldId}>
    {label}
    <span className={cn("relative block w-full min-w-0", className)}>
      <select ref={ref} id={fieldId} aria-invalid={Boolean(error)} aria-describedby={error || hint ? `${fieldId}-help` : undefined} className="theme-control h-11 w-full min-w-0 appearance-none truncate py-2 pl-3.5 pr-10 text-left font-normal leading-normal" {...props}>{children}</select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
    </span>
    {error || hint ? <span id={`${fieldId}-help`} className={cn("text-xs font-normal", error ? "text-error" : "text-muted")}>{error || hint}</span> : null}
  </label>;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & FieldProps>(function Textarea({ label, hint, error, id, className, ...props }, ref) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  return <label className="grid gap-1.5 text-sm font-medium text-foreground" htmlFor={fieldId}>
    {label}
    <textarea ref={ref} id={fieldId} aria-invalid={Boolean(error)} aria-describedby={error || hint ? `${fieldId}-help` : undefined} className={cn("theme-control min-h-28 w-full min-w-0 resize-y px-3.5 py-3 font-normal placeholder:text-muted/70", className)} {...props} />
    {error || hint ? <span id={`${fieldId}-help`} className={cn("text-xs font-normal", error ? "text-error" : "text-muted")}>{error || hint}</span> : null}
  </label>;
});

export function Checkbox({ label, ...props }: CheckboxPrimitive.CheckboxProps & { label: string }) {
  return <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 text-sm text-foreground">
    <CheckboxPrimitive.Root className="grid size-5 shrink-0 place-items-center rounded-md border border-line bg-surface text-primary data-[state=checked]:border-primary" {...props}>
      <CheckboxPrimitive.Indicator><Check className="size-3.5" strokeWidth={3} /></CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
    <span>{label}</span>
  </label>;
}

interface RadioOption { value: string; label: string; }
export function Radio({ label, options, ...props }: RadioPrimitive.RadioGroupProps & { label: string; options: RadioOption[] }) {
  return <fieldset className="grid gap-2">
    <legend className="mb-1 text-sm font-medium text-foreground">{label}</legend>
    <RadioPrimitive.Root className="flex flex-wrap gap-x-5 gap-y-2" aria-label={label} {...props}>
      {options.map((option) => <label key={option.value} className="inline-flex min-h-10 cursor-pointer items-center gap-2.5 text-sm text-foreground">
        <RadioPrimitive.Item value={option.value} className="grid size-5 place-items-center rounded-full border border-line bg-surface data-[state=checked]:border-primary">
          <RadioPrimitive.Indicator className="size-2.5 rounded-full bg-primary" />
        </RadioPrimitive.Item>{option.label}
      </label>)}
    </RadioPrimitive.Root>
  </fieldset>;
}

