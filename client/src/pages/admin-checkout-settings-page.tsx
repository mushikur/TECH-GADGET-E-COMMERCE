import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CreditCard, KeyRound, Save, ShieldCheck, Truck } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { adminCheckoutSettingsService, type CheckoutSettings, type PaymentMethodConfiguration } from "@/services/admin-checkout-settings-service";
import { getErrorMessage } from "@/utils/get-error-message";

const moneyInput = (value?: number) => value == null ? "" : String(value / 100);

export function AdminCheckoutSettingsPage() {
  const settings = useQuery({ queryKey: ["admin", "checkout-settings"], queryFn: adminCheckoutSettingsService.get });
  if (settings.isPending) return <div className="page-container py-16"><LoadingState label="Loading checkout settings…" /></div>;
  if (settings.isError) return <div className="page-container py-16"><ErrorState message={getErrorMessage(settings.error)} onRetry={() => void settings.refetch()} /></div>;
  return <CheckoutSettingsEditor key={JSON.stringify(settings.data)} initial={settings.data} />;
}

function CheckoutSettingsEditor({ initial }: { initial: CheckoutSettings }) {
  const [draft, setDraft] = useState(initial);
  const queryClient = useQueryClient();
  const toast = useToast();
  const mutation = useMutation({
    mutationFn: adminCheckoutSettingsService.update,
    onSuccess: async (saved) => {
      setDraft(saved);
      queryClient.setQueryData(["admin", "checkout-settings"], saved);
      await queryClient.invalidateQueries({ queryKey: ["checkout-options"] });
      toast("Checkout settings saved.", "success");
    },
    onError: (error) => toast(getErrorMessage(error), "error"),
  });
  const updateMethod = (code: PaymentMethodConfiguration["code"], change: Partial<PaymentMethodConfiguration>) => setDraft((current) => ({
    ...current,
    paymentMethods: current.paymentMethods.map((method) => method.code === code ? { ...method, ...change } : method),
  }));
  const activeCount = draft.paymentMethods.filter(({ active }) => active).length;

  return <main className="page-container py-8 sm:py-12">
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-primary">Checkout controls</p><h1 className="type-heading mt-2">Guest access & payments</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Control customer-visible payment choices, limits, and mode. Credentials are encrypted server-side and are never returned to this screen.</p></div><Button asChild variant="outline"><Link to="/admin"><ShieldCheck className="size-4" />Admin home</Link></Button></div>
    <Card className="p-5 sm:p-7"><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-card bg-accent/30 text-primary"><Truck className="size-5" /></span><div><h2 className="type-product">Guest checkout</h2><p className="mt-1 text-sm text-muted">When disabled, customers must sign in before a quote or order can be created.</p></div></div><Checkbox label="Allow guest checkout" checked={draft.guestCheckoutEnabled} onCheckedChange={(checked) => setDraft((current) => ({ ...current, guestCheckoutEnabled: checked === true }))} /></div></Card>
    <div className="mt-6 grid gap-5 lg:grid-cols-2">{draft.paymentMethods.map((method) => <PaymentMethodCard key={method.code} method={method} activeCount={activeCount} onChange={(change) => updateMethod(method.code, change)} />)}</div>
    <div className="sticky bottom-3 z-20 mt-6 flex flex-col gap-3 rounded-card border border-line bg-surface/95 p-4 shadow-lift backdrop-blur sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-muted">Charges are stored in BDT minor units and recalculated by the API.</p><Button disabled={mutation.isPending || activeCount === 0} onClick={() => mutation.mutate(draft)}><Save className="size-4" />{mutation.isPending ? "Saving…" : "Save checkout settings"}</Button></div>
  </main>;
}

const credentialFields: Partial<Record<PaymentMethodConfiguration["code"], Array<{ key: string; label: string }>>> = {
  bkash: [{ key: "username", label: "Username" }, { key: "password", label: "Password" }, { key: "appKey", label: "App key" }, { key: "appSecret", label: "App secret" }, { key: "webhookSecret", label: "Webhook secret" }],
  nagad: [{ key: "merchantId", label: "Merchant ID" }, { key: "merchantPrivateKey", label: "Merchant private key" }, { key: "providerPublicKey", label: "Provider public key" }, { key: "webhookSecret", label: "Webhook secret" }],
  sslcommerz: [{ key: "storeId", label: "Store ID" }, { key: "storePassword", label: "Store password" }, { key: "webhookSecret", label: "Webhook secret" }],
  "other-gateway": [{ key: "apiKey", label: "API key" }, { key: "apiSecret", label: "API secret" }, { key: "webhookSecret", label: "Webhook secret" }],
};

function PaymentMethodCard({ method, activeCount, onChange }: { method: PaymentMethodConfiguration; activeCount: number; onChange: (change: Partial<PaymentMethodConfiguration>) => void }) {
  const online = method.code !== "cash-on-delivery";
  const updateCredential = (key: string, value: string) => onChange({ credentials: { ...(method.credentials ?? {}), [key]: value } });
  return <Card className="p-5 sm:p-6"><div className="flex items-start justify-between gap-4"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-card bg-accent/30 text-primary"><CreditCard className="size-5" /></span><div><h2 className="font-semibold">{method.label}</h2><p className="text-xs text-muted">{method.kind === "manual-wallet" ? "Wallet provider" : method.kind === "gateway" ? "Payment gateway" : "Pay on delivery"}</p></div></div><Checkbox label="Active" checked={method.active} disabled={method.active && activeCount === 1} onCheckedChange={(checked) => onChange({ active: checked === true })} /></div>
    <div className="mt-5 grid gap-4 sm:grid-cols-2"><Input id={`${method.code}-title`} label="Customer title" value={method.label} onChange={(event) => onChange({ label: event.target.value })} maxLength={80} required />{online ? <Select id={`${method.code}-mode`} label="Mode" value={method.mode} onChange={(event) => onChange({ mode: event.target.value as "demo" | "live" })}><option value="demo">Demo — simulated</option><option value="live">Live — real provider</option></Select> : <Input id={`${method.code}-mode`} label="Mode" value="Not applicable" disabled />}<Input id={`${method.code}-charge`} label={method.feeType === "fixed" ? "Charge (BDT)" : "Charge (%)"} type="number" min="0" max={method.feeType === "percent" ? "100" : undefined} step={method.feeType === "fixed" ? "0.01" : "1"} value={method.feeType === "fixed" ? moneyInput(method.feeValue) : method.feeValue} onChange={(event) => onChange({ feeValue: method.feeType === "fixed" ? Math.round(Number(event.target.value) * 100) : Math.round(Number(event.target.value)) })} /><Select id={`${method.code}-charge-type`} label="Charge type" value={method.feeType} onChange={(event) => onChange({ feeType: event.target.value as PaymentMethodConfiguration["feeType"], feeValue: 0 })}><option value="fixed">Fixed amount</option><option value="percent">Percentage</option></Select><Input id={`${method.code}-minimum`} label="Minimum total (BDT)" type="number" min="0" step="0.01" value={moneyInput(method.minimumAmount)} onChange={(event) => onChange({ minimumAmount: Math.round(Number(event.target.value) * 100) })} /><Input id={`${method.code}-maximum`} label="Maximum total (BDT, optional)" type="number" min="0" step="0.01" value={moneyInput(method.maximumAmount)} onChange={(event) => onChange({ maximumAmount: event.target.value ? Math.round(Number(event.target.value) * 100) : undefined })} /><Input id={`${method.code}-maximum-charge`} label="Maximum charge (BDT, optional)" type="number" min="0" step="0.01" value={moneyInput(method.maximumCharge)} onChange={(event) => onChange({ maximumCharge: event.target.value ? Math.round(Number(event.target.value) * 100) : undefined })} /></div>
    <Textarea id={`${method.code}-instructions`} label="Customer instructions (optional)" className="mt-4" value={method.instructions ?? ""} onChange={(event) => onChange({ instructions: event.target.value || undefined })} maxLength={500} hint="Public checkout guidance only. Never place keys, PINs, or OTPs here." />
    {online ? <div className="mt-5 rounded-card border border-line bg-background/60 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><KeyRound className="size-4 text-primary" /><p className="text-sm font-semibold">Write-only credentials</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${method.credentialsConfigured ? "bg-success/10 text-success" : "bg-warning/10 text-warning"}`}>{method.credentialsConfigured ? "Configured" : "Not configured"}</span></div><p className="mt-2 text-xs leading-5 text-muted">Blank fields preserve the encrypted credentials already stored. Saving any field replaces the provider credential bundle.</p><div className="mt-4 grid gap-3 sm:grid-cols-2">{(credentialFields[method.code] ?? []).map((field) => <Input key={field.key} id={`${method.code}-${field.key}`} label={field.label} type="password" autoComplete="new-password" value={method.credentials?.[field.key] ?? ""} onChange={(event) => updateCredential(field.key, event.target.value)} placeholder="Leave blank to preserve" />)}</div>{method.credentialsConfigured ? <div className="mt-3"><Checkbox label="Clear stored credentials when saved" checked={method.clearCredentials ?? false} onCheckedChange={(checked) => onChange({ clearCredentials: checked === true, credentials: checked ? undefined : method.credentials })} /></div> : null}</div> : null}
  </Card>;
}

