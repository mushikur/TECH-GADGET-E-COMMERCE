import * as TabsPrimitive from "@radix-ui/react-tabs";
import type { ReactNode } from "react";

export interface TabItem { value: string; label: string; content: ReactNode; }

export function Tabs({ items, defaultValue, label }: { items: TabItem[]; defaultValue?: string; label: string }) {
  return <TabsPrimitive.Root defaultValue={defaultValue ?? items[0]?.value}>
    <TabsPrimitive.List aria-label={label} className="flex max-w-full flex-wrap gap-x-1 border-b border-line">
      {items.map((item) => <TabsPrimitive.Trigger key={item.value} value={item.value} className="min-h-11 shrink-0 border-b-2 border-transparent px-2.5 py-2.5 text-xs font-medium text-muted transition-colors data-[state=active]:border-primary data-[state=active]:text-foreground hover:text-foreground sm:px-4 sm:py-3 sm:text-sm">{item.label}</TabsPrimitive.Trigger>)}
    </TabsPrimitive.List>
    {items.map((item) => <TabsPrimitive.Content key={item.value} value={item.value} className="min-w-0 pt-5 text-sm leading-6 text-muted">{item.content}</TabsPrimitive.Content>)}
  </TabsPrimitive.Root>;
}

