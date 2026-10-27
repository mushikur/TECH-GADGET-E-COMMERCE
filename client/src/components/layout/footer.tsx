import { ArrowUpRight, Camera, CirclePlay, Network } from "lucide-react";
import { Link } from "react-router";

import { useLocale } from "@/contexts/locale-context";
import { useWebsiteCustomization } from "@/contexts/website-customization-context";

const footerLinks = {
  shop: [["New arrivals", "/#new-arrivals"], ["Best sellers", "/#best-sellers"], ["Flash deals", "/#flash-deals"], ["Accessories", "/#accessories"]],
  company: [["Our story", "/#why"], ["Journal", "/#featured"], ["Careers", "/#newsletter"], ["Design system", "/design-system"]],
  support: [["Contact", "/#newsletter"], ["Delivery", "/#why"], ["Warranty", "/#why"], ["Returns", "/#why"]],
} as const;

export function Footer() {
  const { messages } = useLocale();
  const { brand } = useWebsiteCustomization();
  const groups = [[messages.footer.shop, footerLinks.shop], [messages.footer.company, footerLinks.company], [messages.footer.support, footerLinks.support]] as const;

  return <footer className="border-t border-line bg-secondary text-secondary-foreground">
    <div className="page-container grid gap-10 py-12 sm:py-16 lg:grid-cols-[1.2fr_2fr] lg:gap-18">
      <div><Link to="/" className="inline-flex items-center gap-3 rounded-lg">{brand.logo ? <img src={brand.logo.url} alt={brand.logo.alt || `${brand.name} logo`} width={brand.logo.width ?? 144} height={brand.logo.height ?? 48} className="h-10 w-auto max-w-40 object-contain" /> : <span className="grid size-10 place-items-center rounded-card bg-primary font-black text-primary-foreground">{brand.name.charAt(0).toUpperCase()}</span>}<span className="font-black tracking-[.16em]">{brand.name}</span></Link><p className="mt-5 max-w-xs text-sm leading-6 text-secondary-foreground/65">{messages.footer.tagline}</p><div className="mt-6 flex gap-2"><a href="#newsletter" aria-label="Instagram" className="footer-social"><Camera className="size-4" /></a><a href="#newsletter" aria-label="YouTube" className="footer-social"><CirclePlay className="size-4" /></a><a href="#newsletter" aria-label="LinkedIn" className="footer-social"><Network className="size-4" /></a></div></div>
      <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">{groups.map(([title, links]) => <div key={title}><h2 className="text-xs font-bold uppercase tracking-[.2em] text-primary">{title}</h2><ul className="mt-5 grid gap-3">{links.map(([label, href]) => <li key={label}><a href={href} className="inline-flex items-center gap-1.5 text-sm text-secondary-foreground/65 transition-colors hover:text-secondary-foreground">{label}<ArrowUpRight className="size-3" /></a></li>)}</ul></div>)}</div>
    </div>
    <div className="border-t border-secondary-foreground/10"><div className="page-container flex flex-col gap-2 py-5 text-xs text-secondary-foreground/50 sm:flex-row sm:items-center sm:justify-between"><p>© {new Date().getFullYear()} {brand.name}. {messages.footer.rights}</p><p>{messages.footer.note}</p></div></div>
  </footer>;
}
