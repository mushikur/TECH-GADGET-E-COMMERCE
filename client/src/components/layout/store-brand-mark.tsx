import { useState } from "react";

import { cn } from "@/lib/cn";
import type { WebsiteMedia } from "@/services/website-customization-service";

export function StoreBrandMark({ logo, footer = false }: { logo: WebsiteMedia | null; footer?: boolean }) {
  const [failedUrl, setFailedUrl] = useState<string>();

  if (!logo || logo.url === failedUrl) return null;

  return <img src={logo.url} alt="" width={logo.width ?? 144} height={logo.height ?? 48}
    className={cn("w-auto shrink-0 object-contain motion-safe:animate-[store-brand-in_420ms_ease-out_both]", footer ? "h-10 max-w-40" : "h-9 max-w-20 sm:max-w-36")}
    onError={() => setFailedUrl(logo.url)} />;
}
