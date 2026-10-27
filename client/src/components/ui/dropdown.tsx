import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Check } from "lucide-react";
import type { ReactNode } from "react";

export interface DropdownItem { label: string; onSelect: () => void; disabled?: boolean; selected?: boolean; }

export function Dropdown({ trigger, items, label }: { trigger: ReactNode; items: DropdownItem[]; label: string }) {
  return <DropdownMenu.Root>
    <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Content align="start" sideOffset={8} aria-label={label} className="z-50 min-w-44 rounded-card border border-line bg-surface p-1.5 text-foreground shadow-overlay">
        {items.map((item) => <DropdownMenu.Item key={item.label} disabled={item.disabled} onSelect={item.onSelect} className="flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 text-sm outline-none data-[highlighted]:bg-accent/30 data-[disabled]:opacity-50">
          {item.label}{item.selected ? <Check className="size-4 text-primary" aria-hidden="true" /> : null}
        </DropdownMenu.Item>)}
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>;
}

