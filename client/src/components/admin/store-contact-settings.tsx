import { internationalPhonePattern, isStoreSocialUrl, normalizePublicPhone, storeSocialKeys, storeSocialPlatforms } from "@tech-commerce/shared";
import { useQueryClient } from "@tanstack/react-query";
import { Phone } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Notice } from "@/components/admin/admin-resource-pages";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/form-controls";
import { publishStorefrontCustomization } from "@/lib/storefront-customization-cache";
import { adminPlatformService, type AdminSettings } from "@/services/admin-platform-service";
import { getErrorMessage } from "@/utils/get-error-message";

export function StoreContactSettings({ settings }: { settings: AdminSettings }) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setMessage("");
    setError("");
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    const contactPhone = normalizePublicPhone(value("contactPhone"));
    const whatsappPhone = normalizePublicPhone(value("whatsappPhone"));
    if ([contactPhone, whatsappPhone].some((phone) => phone && !internationalPhonePattern.test(phone))) {
      setError("Enter a Bangladesh mobile number or an international number with the country code.");
      return;
    }
    const invalidPlatform = storeSocialKeys.find((platform) => {
      const url = value(platform);
      return url && !isStoreSocialUrl(platform, url);
    });
    if (invalidPlatform) {
      setError(`Enter a valid HTTPS ${storeSocialPlatforms[invalidPlatform]} link.`);
      return;
    }

    setBusy(true);
    try {
      const updated = await adminPlatformService.updateSettings({
        contactPhone: contactPhone || null,
        whatsappPhone: whatsappPhone || null,
        footer: {
          email: value("contactEmail") || null,
          address: value("contactAddress") || null,
          details: value("contactDetails") || null,
          socialLinks: Object.fromEntries(storeSocialKeys.map((platform) => [platform, value(platform) || null])),
        },
      });
      queryClient.setQueryData(["admin-platform", "settings"], updated);
      await publishStorefrontCustomization(queryClient);
      setMessage("Store contact details saved.");
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  return <Card id="store-contact" className="scroll-mt-28 p-5 sm:p-7">
    <h2 className="text-lg font-black">Contact &amp; social links</h2>
    <p className="mt-1 text-sm text-muted">These details appear in the website footer. Leave a field blank to hide it.</p>
    <form key={JSON.stringify([settings.contactPhone, settings.whatsappPhone, settings.footer])} className="mt-5 grid gap-4" onSubmit={save}>
      {error ? <div role="alert"><Notice tone="error">{error}</Notice></div> : null}
      {message ? <div role="status"><Notice>{message}</Notice></div> : null}
      <Input label="Phone number for calls" name="contactPhone" type="tel" maxLength={48} defaultValue={settings.contactPhone ?? ""} placeholder="+8801XXXXXXXXX" disabled={busy} />
      <Input label="WhatsApp number" name="whatsappPhone" type="tel" maxLength={48} defaultValue={settings.whatsappPhone ?? ""} hint="Customers can open your chat and tap the Call icon in WhatsApp." disabled={busy} />
      <Input label="Public contact email" name="contactEmail" type="email" maxLength={254} defaultValue={settings.footer?.email ?? ""} disabled={busy} />
      <Textarea label="Store address" name="contactAddress" rows={2} maxLength={400} defaultValue={settings.footer?.address ?? ""} disabled={busy} />
      <Textarea label="Contact details" name="contactDetails" rows={3} maxLength={1000} defaultValue={settings.footer?.details ?? ""} hint="For example, write your opening hours or how customers can reach you." disabled={busy} />
      <fieldset className="grid min-w-0 gap-3 border-t border-line pt-3 sm:grid-cols-2">
        <legend className="pr-3 text-sm font-semibold">Social media</legend>
        {storeSocialKeys.map((platform) => <Input key={platform} label={`${storeSocialPlatforms[platform]} link`} name={platform} type="url" maxLength={500} defaultValue={settings.footer?.socialLinks?.[platform] ?? ""} placeholder="https://" disabled={busy} />)}
      </fieldset>
      <Button type="submit" disabled={busy} className="w-fit"><Phone aria-hidden="true" className="size-4" />{busy ? "Saving…" : "Save contact details"}</Button>
    </form>
  </Card>;
}
