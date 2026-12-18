import { useQueryClient } from "@tanstack/react-query";
import { Images, ImageUp, Save } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { Notice } from "@/components/admin/admin-resource-pages";
import { MediaPickerModal } from "@/components/admin/media-picker-modal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Radio } from "@/components/ui/form-controls";
import { useWebsiteCustomization } from "@/contexts/website-customization-context";
import { publishStorefrontCustomization, storefrontConfigKey } from "@/lib/storefront-customization-cache";
import { adminPlatformService, type AdminMedia } from "@/services/admin-platform-service";
import type { WebsiteCustomization } from "@/services/website-customization-service";
import { getErrorMessage } from "@/utils/get-error-message";

type LogoMode = "text" | "image";

export function StoreLogoSettings({ siteName, logoId }: { siteName: string; logoId?: string | null | undefined }) {
  const { brand } = useWebsiteCustomization();
  const queryClient = useQueryClient();
  const [draftMode, setDraftMode] = useState<LogoMode>();
  const [file, setFile] = useState<File>();
  const [selectedMedia, setSelectedMedia] = useState<AdminMedia>();
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string>();
  const [uploaded, setUploaded] = useState<AdminMedia>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const savedMode: LogoMode = logoId ? "image" : "text";
  const mode = draftMode ?? savedMode;
  const canSave = mode === "text" ? savedMode === "image" : Boolean(file || selectedMedia);

  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  async function saveLogo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave || busy) return;
    const form = event.currentTarget;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      let logo: WebsiteCustomization["brand"]["logo"] = null;
      if (mode === "image" && selectedMedia) {
        if (!selectedMedia.publicUrl) throw new Error("The selected image does not have a public URL.");
        logo = { id: selectedMedia.id, url: selectedMedia.publicUrl, alt: selectedMedia.alt ?? "", width: selectedMedia.width ?? null, height: selectedMedia.height ?? null };
      } else if (mode === "image" && file) {
        const asset = uploaded ?? await adminPlatformService.uploadMedia(file, "brand-logo", `${siteName} logo`.slice(0, 180));
        if (!asset.publicUrl) throw new Error("The logo upload did not return an image.");
        setUploaded(asset);
        logo = { id: asset.id, url: asset.publicUrl, alt: asset.alt ?? "", width: asset.width ?? null, height: asset.height ?? null };
      }
      const settings = await adminPlatformService.updateSettings({ logo: logo?.id ?? null });
      await queryClient.cancelQueries({ queryKey: storefrontConfigKey });
      queryClient.setQueryData<WebsiteCustomization>(storefrontConfigKey, (current) => current ? { ...current, brand: { ...current.brand, logo } } : current);
      queryClient.setQueryData(["admin-platform", "settings"], settings);
      void queryClient.invalidateQueries({ queryKey: ["admin-platform", "media"] });
      form.reset();
      setDraftMode(undefined);
      setFile(undefined);
      setSelectedMedia(undefined);
      setPreviewUrl(undefined);
      setUploaded(undefined);
      setMessage("Store logo saved.");
      void publishStorefrontCustomization(queryClient);
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  const image = mode === "image" ? selectedMedia?.publicUrl ?? previewUrl ?? brand.logo?.url : undefined;
  return <Card id="store-logo" className="scroll-mt-24 p-5 sm:p-7">
    <h2 className="text-lg font-black">Store logo</h2>
    <p className="mt-1 text-sm text-muted">Choose how your store name appears beside a logo or by itself.</p>
    <form className="mt-5 grid min-w-0 gap-4" onSubmit={saveLogo}>
      {message ? <div role="status"><Notice>{message}</Notice></div> : null}
      {error ? <div role="alert"><Notice tone="error">{error}</Notice></div> : null}
      <Radio label="Logo style" value={mode} disabled={busy}
        options={[{ value: "text", label: "Text logo" }, { value: "image", label: "Picture logo + store name" }]}
        onValueChange={(value) => {
          setDraftMode(value === "image" ? "image" : "text");
          setFile(undefined);
          setSelectedMedia(undefined);
          setPreviewUrl(undefined);
          setUploaded(undefined);
          setError("");
          setMessage("");
        }} />
      <div aria-label="Logo preview" className="flex min-h-24 min-w-0 items-center justify-center gap-3 rounded-xl border border-line bg-background p-3">
        {image ? <img src={image} alt="" className="h-10 w-auto max-w-24 shrink-0 object-contain" /> : null}
        <span className="min-w-0 wrap-anywhere text-base font-black">{siteName}</span>
      </div>
      {mode === "image" ? <div className="grid gap-3">
        <Button type="button" variant="outline" className="w-fit" disabled={busy} onClick={() => setMediaPickerOpen(true)}><Images className="size-4" />Select image from media</Button>
        <Input label="Or upload logo image" name="logo" type="file" accept="image/png,image/jpeg,image/webp,image/avif" hint="PNG, JPEG, WebP or AVIF. A transparent PNG works well." disabled={busy}
          className="block min-w-0 py-2.5 file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-accent/30 file:px-2 file:py-1 file:font-semibold file:text-foreground"
          onChange={(event) => {
            const selected = event.target.files?.[0];
            setSelectedMedia(undefined);
            setPreviewUrl(selected ? URL.createObjectURL(selected) : undefined);
            setFile(selected);
            setUploaded(undefined);
            setError("");
            setMessage("");
          }} />
      </div> : null}
      <Button type="submit" disabled={!canSave || busy} className="w-fit">{mode === "image" ? <ImageUp className="size-4" /> : <Save className="size-4" />}{busy ? "Saving logo…" : "Save logo"}</Button>
    </form>
    <MediaPickerModal
      open={mediaPickerOpen}
      onOpenChange={setMediaPickerOpen}
      selectedIds={selectedMedia ? [selectedMedia.id] : logoId ? [logoId] : []}
      onSelect={([asset]) => {
        if (!asset) return;
        setSelectedMedia(asset);
        setFile(undefined);
        setPreviewUrl(undefined);
        setUploaded(undefined);
        setError("");
        setMessage("");
      }}
      title="Select store logo"
      description="Choose an image from your media library to use as your store logo."
    />
  </Card>;
}
