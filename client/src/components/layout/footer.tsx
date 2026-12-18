import { internationalPhonePattern, isStoreSocialUrl, storeSocialKeys, storeSocialPlatforms } from "@tech-commerce/shared";
import { Camera, CheckCircle2, Headphones, LockKeyhole, Mail, MapPin, MessageCircle, Music2, Phone, Play, ShieldCheck, ThumbsUp, Truck, type LucideIcon } from "lucide-react";
import type { FormEvent } from "react";
import { Link } from "react-router";
import { StoreBrandMark } from "@/components/layout/store-brand-mark";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/form-controls";

import { useLocale } from "@/contexts/locale-context";
import { useWebsiteCustomization } from "@/contexts/website-customization-context";
import { homeContent } from "@/i18n/home-content";

const socialIcons = { facebook: null, instagram: Camera, youtube: Play, tiktok: Music2, whatsapp: MessageCircle } as const;
const benefitIcons = new Map<string, LucideIcon>([
  ["shield", ThumbsUp], ["message", Headphones], ["truck", Truck], ["check", LockKeyhole], ["package", ShieldCheck],
]);
const contactLine = "flex w-fit max-w-full items-start gap-2.5 rounded text-sm text-muted hover:text-primary hover:underline";
const contactIcon = "mt-0.5 size-4 shrink-0 text-primary";

export function Footer() {
  const { locale, messages } = useLocale();
  const { brand, contact, footer, homepage } = useWebsiteCustomization();
  const copy = messages.footer;
  const trust = homepage.sections.find(({ key }) => key === "trust");
  const benefits = trust?.items.length ? trust.items.map((item) => ({ ...item[locale], key: item.key, icon: item.icon })) : homeContent[locale].trustItems;
  const links = [
    [messages.nav.shop, "/shop"],
    [messages.nav.categories, "/#categories"],
    [messages.nav.deals, "/shop?minDiscountPercent=20"],
    [copy.track, "/track-order"],
    [messages.nav.account, "/account"],
  ] as const;
  const phone = contact?.phone && internationalPhonePattern.test(contact.phone) ? contact.phone : null;
  const email = footer?.email && /^[^\s@]+@[^\s@]+$/.test(footer.email) ? encodeURIComponent(footer.email).replace("%40", "@") : null;
  const whatsapp = contact?.whatsappPhone && internationalPhonePattern.test(contact.whatsappPhone) ? contact.whatsappPhone.slice(1) : null;
  const socials = storeSocialKeys.flatMap<{ label: string; url: string; Icon: LucideIcon | null }>((platform) => {
    const url = footer?.socialLinks?.[platform];
    return url && isStoreSocialUrl(platform, url) ? [{ label: storeSocialPlatforms[platform], url, Icon: socialIcons[platform] }] : [];
  });

  if (whatsapp) socials.push({ label: "WhatsApp", url: `https://wa.me/${whatsapp}`, Icon: socialIcons.whatsapp });
  const hasContactInfo = Boolean(email || phone || footer?.address || footer?.details || whatsapp);

  function openDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const message = String(data.get("message") ?? "").trim();
    if (!message) return;
    const name = String(data.get("name") ?? "").trim();
    const body = [name, message].filter(Boolean).join("\n\n");
    const channel = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
    if (whatsapp && (channel === "whatsapp" || !email)) {
      window.open(`https://wa.me/${whatsapp}?text=${encodeURIComponent(body)}`, "_blank", "noopener,noreferrer");
    } else if (email) {
      window.location.href = `mailto:${email}?subject=${encodeURIComponent(messages.footer.inquiry)}&body=${encodeURIComponent(body)}`;
    }
  }

  return <footer className="border-t border-line bg-surface text-foreground">
    {trust?.enabled !== false ? <div className="border-b border-line bg-accent/25">
      <ul className="page-container grid gap-4 py-6 min-[400px]:grid-cols-2 lg:grid-cols-4 lg:gap-6 lg:py-8">
        {benefits.map((item) => {
          const Icon = benefitIcons.get(item.icon ?? "") ?? CheckCircle2;
          return <li key={item.key} className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full border border-primary/30 bg-surface text-primary sm:size-12"><Icon className="size-5" aria-hidden="true" /></span>
            <div className="min-w-0 pt-0.5"><p className="wrap-anywhere font-semibold">{item.title}</p>{item.description ? <p className="mt-1 text-sm leading-5 text-muted">{item.description}</p> : null}</div>
          </li>;
        })}
      </ul>
    </div> : null}
    <div className="page-container grid grid-cols-1 items-start gap-x-5 gap-y-6 py-7 min-[360px]:grid-cols-2 sm:gap-x-8 sm:py-11 lg:grid-cols-[1fr_1.35fr_.8fr_1fr]">
      <div className="min-[360px]:col-span-2 min-w-0 sm:col-span-1">
        {(() => {
          const imageOnlyLogo = brand.logoDisplay === "image-only" && Boolean(brand.logo);
          const brandName = <span className="wrap-anywhere">{brand.name}</span>;
          return <Link to="/" aria-label={`${brand.name} home`} className="inline-flex max-w-full flex-wrap items-center gap-2.5 rounded-lg text-lg font-bold">
            <StoreBrandMark logo={brand.logo} footer imageOnly={imageOnlyLogo} fallback={imageOnlyLogo ? brandName : null} />
            {imageOnlyLogo ? null : brandName}
          </Link>;
        })()}
        <p className="mt-3 max-w-xs text-sm leading-6 text-muted">{copy.tagline}</p>
      </div>
      {hasContactInfo ? <section id="contact-us" aria-labelledby="footer-contact-heading" className="col-span-2 min-w-0 scroll-mt-32 sm:col-span-1">
        <h2 id="footer-contact-heading" className="text-base font-bold">{copy.contact}</h2>
        <div className="mt-3 grid gap-3">
          {email ? <a href={`mailto:${email}`} className={contactLine}><Mail aria-hidden="true" className={contactIcon} /><span className="min-w-0 wrap-anywhere">{footer?.email}</span></a> : null}
          {phone ? <a href={`tel:${phone}`} className={contactLine}><Phone aria-hidden="true" className={contactIcon} /><bdi>{phone}</bdi></a> : null}
          {footer?.address ? <address className="flex items-start gap-2.5 text-sm text-muted not-italic"><MapPin aria-hidden="true" className={contactIcon} /><span className="min-w-0 whitespace-pre-line wrap-anywhere">{footer.address}</span></address> : null}
          {footer?.details ? <p className="text-sm leading-relaxed whitespace-pre-line wrap-anywhere text-muted">{footer.details}</p> : null}
        </div>
        {email || whatsapp ? <details className="mt-3 max-w-md rounded-lg border border-line bg-background px-3 py-2">
          <summary className="cursor-pointer rounded text-sm font-semibold text-primary">{copy.write}</summary>
          <form onSubmit={openDraft} className="mt-3 grid gap-3 rounded-lg bg-surface p-3 text-foreground">
            <Input name="name" label={copy.name} maxLength={80} autoComplete="name" />
            <Textarea name="message" label={copy.message} required maxLength={700} rows={3} />
            <p className="text-xs text-muted">{copy.draftHelp}</p>
            <div className="flex flex-wrap gap-2">
              {email ? <Button type="submit" value="email" size="sm">{copy.openEmail}</Button> : null}
              {whatsapp ? <Button type="submit" value="whatsapp" size="sm" variant={email ? "outline" : "primary"}>{copy.openWhatsApp}</Button> : null}
            </div>
          </form>
        </details> : null}
      </section> : null}
      <nav aria-label={copy.quickLinks} className="min-w-0">
        <h2 className="text-base font-bold">{copy.quickLinks}</h2>
        <ul className="mt-2 grid">{links.map(([label, href]) => <li key={href}><Link to={href} className="inline-flex min-h-10 items-center rounded text-sm text-muted hover:text-primary hover:underline sm:min-h-8">{label}</Link></li>)}</ul>
      </nav>
      {socials.length ? <nav aria-label={copy.social} className="min-w-0">
        <h2 className="text-base font-bold">{copy.social}</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {socials.map(({ label, url, Icon }) => <li key={label}><a href={url} target="_blank" rel="noopener noreferrer" aria-label={label} title={label} className="grid size-11 place-items-center rounded-full border border-line bg-background text-primary shadow-soft hover:border-primary hover:bg-accent/25">
            {Icon ? <Icon aria-hidden="true" className="size-5" /> : <span aria-hidden="true" className="text-xl font-black leading-none">f</span>}
          </a></li>)}
        </ul>
      </nav> : null}
    </div>
    <div className="border-t border-line bg-secondary text-secondary-foreground">
      <div className="page-container flex flex-wrap items-center justify-center gap-x-4 gap-y-1 py-4 text-center text-xs">
        <p>© {new Date().getFullYear()} {brand.name}. {copy.rights}</p>
        <p>
          <a
            href="https://unisoftsolution.com"
            target="_blank"
            rel="noopener noreferrer"
            className="underline-offset-4 hover:underline"
          >
            Developed by <strong className="font-semibold">Unisoft Solution</strong>
          </a>
        </p>
      </div>
    </div>
  </footer>;
}
