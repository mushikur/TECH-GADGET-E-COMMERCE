import * as AlertDialog from "@radix-ui/react-alert-dialog";
import * as Dialog from "@radix-ui/react-dialog";
import { motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { useState, type ReactNode } from "react";

import { motionPresets, motionTransition } from "@/motion/presets";
import { Button } from "./button";
import { IconButton } from "./icon-button";

const backdrop = "fixed inset-0 z-50 bg-secondary/45 backdrop-blur-[3px] data-[state=open]:animate-in";

export function Modal({ trigger, title, description, children, open, onOpenChange, size = "default" }: { trigger?: ReactNode; title: string; description?: string; children: ReactNode; open?: boolean; onOpenChange?: (open: boolean) => void; size?: "default" | "lg" }) {
  const reducedMotion = useReducedMotion();
  const widthClass = size === "lg" ? "w-[min(calc(100vw-2rem),56rem)]" : "w-[min(calc(100vw-2rem),32rem)]";
  return <Dialog.Root {...(open === undefined ? {} : { open })} {...(onOpenChange ? { onOpenChange } : {})}>
    {trigger ? <Dialog.Trigger asChild>{trigger}</Dialog.Trigger> : null}
    <Dialog.Portal>
      <Dialog.Overlay className={backdrop} />
      <Dialog.Content asChild>
        <motion.div initial={reducedMotion ? false : "hidden"} animate="visible" variants={motionPresets.modal} transition={motionTransition} className={`fixed left-1/2 top-1/2 z-50 ${widthClass} max-h-[min(88dvh,48rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-card border border-line bg-surface p-5 text-foreground shadow-overlay sm:p-7`}>
          <div className="flex items-start justify-between gap-4"><div><Dialog.Title className="text-xl font-semibold tracking-tight">{title}</Dialog.Title>{description ? <Dialog.Description className="mt-2 text-sm leading-6 text-muted">{description}</Dialog.Description> : null}</div><Dialog.Close asChild><IconButton label="Close dialog" tone="ghost"><X className="size-5" /></IconButton></Dialog.Close></div>
          <div className="mt-5">{children}</div>
        </motion.div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

export function Drawer({ trigger, title, description, children, open: controlledOpen, onOpenChange }: { trigger?: ReactNode; title: string; description?: string; children: ReactNode | ((close: () => void) => ReactNode); open?: boolean; onOpenChange?: (open: boolean) => void }) {
  const reducedMotion = useReducedMotion();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = (next: boolean) => { if (controlledOpen === undefined) setInternalOpen(next); onOpenChange?.(next); };
  return <Dialog.Root open={open} onOpenChange={setOpen}>
    {trigger ? <Dialog.Trigger asChild>{trigger}</Dialog.Trigger> : null}
    <Dialog.Portal>
      <Dialog.Overlay className={backdrop} />
      <Dialog.Content asChild>
        <motion.div initial={reducedMotion ? false : "hidden"} animate="visible" variants={motionPresets.drawer} transition={motionTransition} className="fixed inset-y-0 right-0 z-50 flex w-[min(100vw,26rem)] flex-col overflow-y-auto border-l border-line bg-surface p-5 text-foreground shadow-overlay sm:p-7">
          <div className="flex items-start justify-between gap-4"><div><Dialog.Title className="text-xl font-semibold tracking-tight">{title}</Dialog.Title>{description ? <Dialog.Description className="mt-2 text-sm leading-6 text-muted">{description}</Dialog.Description> : null}</div><Dialog.Close asChild><IconButton label="Close drawer" tone="ghost"><X className="size-5" /></IconButton></Dialog.Close></div>
          <div className="mt-6 flex-1">{typeof children === "function" ? children(() => setOpen(false)) : children}</div>
        </motion.div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

export function ConfirmationDialog({ trigger, title, description, confirmLabel = "Confirm", cancelLabel = "Cancel", onConfirm }: { trigger: ReactNode; title: string; description: string; confirmLabel?: string; cancelLabel?: string; onConfirm: () => void }) {
  return <AlertDialog.Root>
    <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>
    <AlertDialog.Portal>
      <AlertDialog.Overlay className={backdrop} />
      <AlertDialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(calc(100vw-2rem),28rem)] -translate-x-1/2 -translate-y-1/2 rounded-card border border-line bg-surface p-6 text-foreground shadow-overlay">
        <AlertDialog.Title className="text-xl font-semibold">{title}</AlertDialog.Title>
        <AlertDialog.Description className="mt-2 text-sm leading-6 text-muted">{description}</AlertDialog.Description>
        <div className="mt-6 flex flex-wrap justify-end gap-2"><AlertDialog.Cancel asChild><Button variant="outline">{cancelLabel}</Button></AlertDialog.Cancel><AlertDialog.Action asChild><Button onClick={onConfirm}>{confirmLabel}</Button></AlertDialog.Action></div>
      </AlertDialog.Content>
    </AlertDialog.Portal>
  </AlertDialog.Root>;
}

