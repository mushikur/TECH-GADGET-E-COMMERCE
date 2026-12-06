import { internationalPhonePattern } from "@tech-commerce/shared";
import { MessageCircle, Phone } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useLocale } from "@/contexts/locale-context";
import { useWebsiteCustomization } from "@/contexts/website-customization-context";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/money";

interface WhatsAppProduct {
  name: string;
  sku: string;
  price: number;
  quantity: number;
  href: string;
  variant?: string | undefined;
  description?: string | undefined;
  imageUrl?: string | undefined;
}

function publicUrl(value?: string) {
  if (!value) return null;
  try {
    const url = new URL(value, window.location.origin);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function StoreContactLinks({ className, onNavigate, floating = false, product }: { className?: string; onNavigate?: () => void; floating?: boolean; product?: WhatsAppProduct }) {
  const { locale, messages } = useLocale();
  const { contact } = useWebsiteCustomization();
  const phone = contact?.phone && internationalPhonePattern.test(contact.phone) ? contact.phone : null;
  const whatsapp = contact?.whatsappPhone && internationalPhonePattern.test(contact.whatsappPhone) ? contact.whatsappPhone.slice(1) : null;
  if (!phone && !whatsapp) return null;

  const buttonClass = floating ? "size-12 rounded-full p-0 shadow-lift" : "min-h-11";
  const iconClass = floating ? "size-5" : "size-4";
  const bn = locale === "bn";
  const numberLocale = bn ? "bn-BD" : "en-BD";
  const productUrl = publicUrl(product?.href);
  const imageUrl = publicUrl(product?.imageUrl);
  const description = product?.description?.trim().replace(/\s+/gu, " ").slice(0, 180);
  const orderMessage = product ? [
    bn ? "হ্যালো, আমি এই পণ্যটি অর্ডার করতে চাই।" : "Hello, I would like to order this product.",
    "",
    product.name,
    `${bn ? "পণ্য কোড" : "Product code"}: ${product.sku}`,
    ...(product.variant ? [`${bn ? "ভ্যারিয়েন্ট" : "Variant"}: ${product.variant}`] : []),
    `${bn ? "প্রতি পণ্যের দাম" : "Unit price"}: ${formatMoney(product.price, numberLocale)}`,
    `${bn ? "পরিমাণ" : "Quantity"}: ${product.quantity.toLocaleString(numberLocale)}`,
    ...(description ? [description] : []),
    ...(productUrl ? ["", `${bn ? "পণ্যের লিংক" : "Product link"}: ${productUrl}`] : []),
    ...(imageUrl ? [`${bn ? "পণ্যের ছবি" : "Product photo"}: ${imageUrl}`] : []),
  ].join("\n") : null;

  return <div className={cn("flex gap-2", floating ? "flex-col" : "flex-wrap", className)}>
    {phone ? <Button asChild size="sm" variant={product ? "outline" : "primary"} className={buttonClass}><a href={`tel:${phone}`} onClick={onNavigate} title={floating ? messages.footer.call : undefined}><Phone aria-hidden="true" className={iconClass} /><span className={floating ? "sr-only" : undefined}>{messages.footer.call}{product ? <bdi className="ml-2">{phone}</bdi> : null}</span></a></Button> : null}
    {whatsapp ? <Button asChild size="sm" className={cn(buttonClass, (floating || product) && "bg-success text-background hover:bg-success/90")}><a href={`https://wa.me/${whatsapp}${orderMessage ? `?${new URLSearchParams({ text: orderMessage })}` : ""}`} target="_blank" rel="noopener noreferrer" onClick={onNavigate} title={floating ? "WhatsApp" : undefined}>
      {floating ? <span aria-hidden="true" className="relative grid size-6 place-items-center"><MessageCircle className="absolute inset-0 size-6" /><Phone className="size-3" /></span> : <MessageCircle aria-hidden="true" className={iconClass} />}
      <span className={floating ? "sr-only" : undefined}>{product ? (locale === "bn" ? "WhatsApp-এ অর্ডার করুন" : "Order on WhatsApp") : "WhatsApp"}</span></a></Button> : null}
  </div>;
}
