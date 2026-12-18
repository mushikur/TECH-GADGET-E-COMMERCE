import { createContext, useContext, useState, type PropsWithChildren } from "react";
import { CheckCircle2, CircleAlert, Info, X } from "lucide-react";

import { IconButton } from "./icon-button";

type ToastTone = "info" | "success" | "error";
interface ToastItem { id: number; message: string; tone: ToastTone; }
interface ToastContextValue { toast: (message: string, tone?: ToastTone) => void; }
const ToastContext = createContext<ToastContextValue | null>(null);
let nextToastId = 0;

export function ToastProvider({ children }: PropsWithChildren) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const dismiss = (id: number) => setItems((current) => current.filter((item) => item.id !== id));
  const toast = (message: string, tone: ToastTone = "info") => {
    const id = ++nextToastId;
    setItems((current) => [...current.slice(-2), { id, message, tone }]);
    window.setTimeout(() => dismiss(id), 4500);
  };
  const icons = { info: Info, success: CheckCircle2, error: CircleAlert };
  return <ToastContext.Provider value={{ toast }}>
    {children}
    <div className="pointer-events-none fixed inset-x-4 top-4 z-[70] mx-auto flex w-[min(calc(100vw-2rem),24rem)] flex-col gap-2 sm:inset-x-auto sm:top-auto sm:bottom-4 sm:right-4 sm:mx-0" aria-live="polite" aria-atomic="false">
      {items.map((item) => { const Icon = icons[item.tone]; return <div key={item.id} role={item.tone === "error" ? "alert" : "status"} className="pointer-events-auto flex items-start gap-3 rounded-card border border-line bg-surface-raised p-3 text-sm text-foreground shadow-overlay"><Icon className={`mt-0.5 size-4 shrink-0 ${item.tone === "error" ? "text-error" : item.tone === "success" ? "text-success" : "text-primary"}`} aria-hidden="true" /><p className="min-w-0 flex-1 py-0.5">{item.message}</p><IconButton label="Dismiss notification" tone="ghost" className="-my-1 -mr-1 size-8" onClick={() => dismiss(item.id)}><X className="size-4" /></IconButton></div>; })}
    </div>
  </ToastContext.Provider>;
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within ToastProvider.");
  return context.toast;
}

