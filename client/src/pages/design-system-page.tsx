import { ArrowLeft, ArrowRight, Bell, ChevronDown, Heart, Minus, Moon, MoreHorizontal, Plus, Search, Sun } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";

import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Badge, DiscountBadge } from "@/components/ui/badge";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dropdown } from "@/components/ui/dropdown";
import { Checkbox, Input, Radio, Select, Textarea } from "@/components/ui/form-controls";
import { IconButton } from "@/components/ui/icon-button";
import { ConfirmationDialog, Drawer, Modal } from "@/components/ui/overlays";
import { Pagination } from "@/components/ui/pagination";
import { PriceDisplay } from "@/components/ui/price-display";
import { ProductCard } from "@/components/ui/product-card";
import { Rating } from "@/components/ui/rating";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs } from "@/components/ui/tabs";
import { Tooltip } from "@/components/ui/tooltip";
import { useToast } from "@/components/ui/toast";
import { useLocale } from "@/contexts/locale-context";
import { motionPresets, motionTransition } from "@/motion/presets";
import { useTheme } from "@/theme/theme-context";

function Section({ eyebrow, title, children, id }: { eyebrow: string; title: string; children: ReactNode; id?: string }) {
  return <section id={id} className="scroll-mt-24 py-10 sm:py-14"><div className="mb-6"><p className="text-xs font-bold uppercase tracking-[.22em] text-primary">{eyebrow}</p><h2 className="type-heading mt-2">{title}</h2></div>{children}</section>;
}

function DemoCard({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return <Card className={`p-4 sm:p-6 ${className}`}><p className="mb-5 text-[11px] font-semibold uppercase tracking-[.17em] text-muted">{label}</p>{children}</Card>;
}

export function DesignSystemPage() {
  const { messages, locale } = useLocale();
  const { mode, toggleMode, config } = useTheme();
  const reducedMotion = useReducedMotion();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [radio, setRadio] = useState("standard");
  const [select, setSelect] = useState("all");
  const [menuSelection, setMenuSelection] = useState("Latest");
  const paletteKeys = ["primary", "secondary", "accent", "background", "surface", "text", "mutedText", "border", "success", "warning", "error"] as const;

  return <div className="page-container pb-16">
    <div className="pt-8"><Breadcrumb items={[{ label: messages.nav.home, href: "/" }, { label: messages.nav.designSystem }]} /></div>
    <motion.header initial={reducedMotion ? false : "hidden"} animate="visible" variants={motionPresets.fadeUp} transition={motionTransition} className="relative mt-8 overflow-hidden rounded-[calc(var(--tc-radius)*1.5)] border border-line bg-surface p-6 shadow-soft subtle-grid sm:p-10 lg:p-14">
      <div className="warm-glow pointer-events-none absolute -right-28 -top-28 size-[30rem]" aria-hidden="true" />
      <div className="relative max-w-3xl"><Badge tone="primary">/ Design system v02</Badge><h1 className="type-hero mt-5">{messages.showcase.title}</h1><p className="mt-5 max-w-2xl text-base leading-7 text-muted sm:text-lg">{messages.showcase.body}</p><div className="mt-7 flex flex-wrap gap-3"><Button asChild><a href="#components">{messages.showcase.components}<ArrowRight className="size-4" /></a></Button><Button variant="outline" onClick={toggleMode}>{mode === "light" ? <Moon className="size-4" /> : <Sun className="size-4" />}{mode === "light" ? "Dark mode" : "Light mode"}</Button></div></div>
    </motion.header>

    <Section eyebrow="01 / Foundation" title={messages.showcase.palette}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {paletteKeys.map((key) => <Card key={key} className="p-2.5"><div className="aspect-[1.4] rounded-[calc(var(--tc-radius)*.6)] border border-line/50" style={{ backgroundColor: config.colors[mode][key] }} /><p className="mt-3 text-xs font-semibold capitalize text-foreground">{key.replace(/([A-Z])/g, " $1")}</p><p className="mt-0.5 font-mono text-[10px] text-muted">{config.colors[mode][key]}</p></Card>)}
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-2"><DemoCard label="Typography / English & বাংলা"><h3 className="text-3xl font-semibold tracking-[-.045em] sm:text-4xl">Designed to feel effortless.</h3><p className="mt-3 max-w-xl leading-7 text-muted">Refined letter spacing and a clear scale make small details feel significant across product and admin surfaces.</p><p lang="bn" className="mt-5 text-2xl font-semibold leading-snug">প্রযুক্তি কেনাকাটায় নতুন অভিজ্ঞতা।</p><p lang="bn" className="mt-2 text-sm leading-7 text-muted">বাংলা লেখা যেন সব পর্দায় সহজে পড়া যায়।</p></DemoCard><DemoCard label="Spacing / Radius / Shadow"><div className="flex flex-wrap items-end gap-3">{Object.entries(config.spacing).map(([key, value]) => <div key={key} className="text-center"><div className="mx-auto rounded-lg bg-accent" style={{ width: value, height: value }} /><p className="mt-2 text-xs text-muted">{key}</p></div>)}</div><div className="mt-6 flex flex-wrap gap-3"><span className="rounded-card border border-line bg-background px-4 py-3 text-sm">Radius token</span><span className="rounded-card bg-surface px-4 py-3 text-sm shadow-lift">Lift shadow</span></div></DemoCard></div>
    </Section>

    <Section eyebrow="02 / Elements" title="Actions and form controls" id="components">
      <div className="grid gap-4 lg:grid-cols-2">
        <DemoCard label="Button / IconButton / Tooltip"><div className="flex flex-wrap items-center gap-2.5"><Button onClick={() => toast("Primary action is ready.", "success")}>Primary action<ArrowRight className="size-4" /></Button><Button variant="secondary">Secondary</Button><Button variant="outline">Outline</Button><Button variant="ghost">Ghost</Button><Tooltip content="Save for later"><IconButton label="Save for later" onClick={() => toast("Saved for later.")}><Heart className="size-5" /></IconButton></Tooltip><IconButton label="Notifications" tone="ghost"><Bell className="size-5" /></IconButton></div><p className="mt-5 text-xs text-muted">Hover, focus, press, and disabled states are shared across actions.</p><Button className="mt-3" disabled>Unavailable</Button></DemoCard>
        <DemoCard label="Input / Select / Textarea"><div className="grid gap-4"><Input label="Search products" placeholder="Try ‘wireless audio’" type="search" /><Select label="Category" value={select} onChange={(event) => setSelect(event.target.value)}><option value="all">All categories</option><option value="audio">Audio</option><option value="mobile">Mobile</option></Select><Textarea label="Notes" placeholder="A little more detail…" rows={3} /></div></DemoCard>
        <DemoCard label="Checkbox / Radio"><div className="grid gap-4"><Checkbox label="Show items in stock" defaultChecked /><Checkbox label="Include new arrivals" /><Radio label="Delivery preference" value={radio} onValueChange={setRadio} options={[{ value: "standard", label: "Standard" }, { value: "express", label: "Express" }]} /></div></DemoCard>
        <DemoCard label="Badge / DiscountBadge / Rating / PriceDisplay"><div className="flex flex-wrap items-center gap-2"><Badge>New</Badge><Badge tone="primary">Featured</Badge><Badge tone="success">In stock</Badge><Badge tone="warning">Low stock</Badge><Badge tone="error">Unavailable</Badge><DiscountBadge percent={18} /></div><div className="mt-5 flex flex-wrap items-center gap-5"><Rating value={4.8} count={128} /><PriceDisplay amount={3490} originalAmount={4290} locale={locale === "bn" ? "bn-BD" : "en-BD"} /></div></DemoCard>
      </div>
    </Section>

    <Section eyebrow="03 / Commerce preview" title="Product presentation">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><ProductCard category="Audio" title="Wireless sound, made personal" price={3490} originalPrice={4290} rating={4.8} reviewCount={128} badge="Design preview" /><ProductCard category="Smart devices" title="A more thoughtful everyday companion" price={5990} rating={4.6} reviewCount={48} /><ProductCard category="Accessories" title="The little details, upgraded" price={1490} originalPrice={1790} rating={4.9} reviewCount={64} /></div>
      <p className="mt-3 text-xs text-muted">Illustrative card content for component review. Catalog data arrives in a later phase.</p>
    </Section>

    <Section eyebrow="04 / Navigation" title="Explore with ease">
      <div className="grid gap-4 lg:grid-cols-2"><DemoCard label="Tabs / Breadcrumb"><Tabs label="Product information" items={[{ value: "overview", label: "Overview", content: "A clean structure for product highlights and the details that matter." }, { value: "specs", label: "Specifications", content: "Technical details will live here when the product catalog is connected." }, { value: "delivery", label: "Delivery", content: "Delivery information will come from store configuration." }]} /><div className="mt-6"><Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Audio", href: "/design-system" }, { label: "Wireless sound" }]} /></div></DemoCard><DemoCard label="Dropdown / Pagination"><Dropdown label="Sort examples" trigger={<Button variant="outline">Sort: {menuSelection}<ChevronDown className="size-4" /></Button>} items={["Latest", "Price: low to high", "Top rated"].map((label) => ({ label, selected: menuSelection === label, onSelect: () => setMenuSelection(label) }))} /><div className="mt-8"><Pagination page={page} pageCount={4} onPageChange={setPage} /></div></DemoCard></div>
    </Section>

    <Section eyebrow="05 / Feedback" title="Clear at every moment">
      <div className="grid gap-4 lg:grid-cols-2"><DemoCard label="Modal / Drawer / ConfirmationDialog / Toast"><div className="flex flex-wrap gap-2"><Modal title="A closer look" description="Modal content stays focused and accessible." trigger={<Button variant="outline">Open modal<Plus className="size-4" /></Button>}><p className="text-sm leading-6 text-muted">Use this space for richer product or account information. Escape closes the dialog and focus returns to its trigger.</p></Modal><Drawer title="Your panel" description="Useful on desktop and mobile." trigger={<Button variant="outline">Open drawer<MoreHorizontal className="size-4" /></Button>}><div className="space-y-3"><Card className="p-4 text-sm">A responsive side panel for filters, navigation, or cart content.</Card><Button variant="secondary">Continue</Button></div></Drawer><ConfirmationDialog title="Confirm this action?" description="A clear confirmation pattern for actions that need an explicit decision." trigger={<Button variant="outline">Confirm action</Button>} onConfirm={() => toast("Action confirmed.", "success")} /><Button onClick={() => toast("A helpful update has arrived.")}>Show toast<Bell className="size-4" /></Button></div><div className="mt-6 flex items-center gap-2 text-xs text-muted"><Search className="size-4" />Keyboard and touch interactions are supported.</div></DemoCard><DemoCard label="Skeleton / LoadingState / ErrorState"><div className="space-y-3"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-full" /><Skeleton className="h-20 w-full" /></div><div className="mt-5"><LoadingState label="Loading details…" /></div><div className="mt-5"><ErrorState message="Something did not load. Please try again." onRetry={() => toast("Retry started.")} /></div></DemoCard><DemoCard label="EmptyState" className="lg:col-span-2"><EmptyState title="Nothing here yet" description="When content is missing, the next step stays obvious." action={<Button variant="outline" onClick={() => toast("Exploration started.")}>Explore more<ArrowRight className="size-4" /></Button>} /></DemoCard></div>
    </Section>

    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-8"><Button asChild variant="ghost"><Link to="/"><ArrowLeft className="size-4" />Back home</Link></Button><span className="flex items-center gap-2 text-sm text-muted"><Minus className="size-4" />Made to scale<Plus className="size-4" /></span></div>
  </div>;
}

