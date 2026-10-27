import * as TabsPrimitive from "@radix-ui/react-tabs";
import type { ReactNode } from "react";

export interface TabItem { value: string; label: string; content: ReactNode; }

export function Tabs({ items, defaultValue, label }: { items: TabItem[]; defaultValue?: string; label: string }) {
  return <TabsPrimitive.Root defaultValue={defaultValue ?? items[0]?.value}>
    <TabsPrimitive.List aria-label={label} className="flex max-w-full gap-1 overflow-x-auto border-b border-line">
      {items.map((item) => <TabsPrimitive.Trigger key={item.value} value={item.value} className="shrink-0 border-b-2 border-transparent px-4 py-3 text-sm font-medium text-muted transition-colors data-[state=active]:border-primary data-[state=active]:text-foreground hover:text-foreground">{item.label}</TabsPrimitive.Trigger>)}
    </TabsPrimitive.List>
    {items.map((item) => <TabsPrimitive.Content key={item.value} value={item.value} className="min-w-0 pt-5 text-sm leading-6 text-muted">{item.content}</TabsPrimitive.Content>)}
  </TabsPrimitive.Root>;
}

