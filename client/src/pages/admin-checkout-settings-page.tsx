import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, ChevronDown, CreditCard, KeyRound, Save, SlidersHorizontal, Smartphone, UserCheck } from "lucide-react";
import { useState } from "react";

import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { adminCheckoutSettingsService, type CheckoutSettings, type PaymentMethodConfiguration } from "@/services/admin-checkout-settings-service";
import { getErrorMessage } from "@/utils/get-error-message";

const moneyInput = (value?: number) => (value == null ? "" : String(value / 100));

function formatFee(method: PaymentMethodConfiguration) {
  if (!method.feeValue) return "No fee";
  return method.feeType === "fixed" ? `+৳${(method.feeValue / 100).toLocaleString("en-US")}` : `+${method.feeValue}%`;
}

function renderMethodIcon(method: PaymentMethodConfiguration) {
  if (method.code === "cash-on-delivery") return <Banknote className="size-5" />;
  if (method.kind === "manual-wallet") return <Smartphone className="size-5" />;
  return <CreditCard className="size-5" />;
}

const credentialFields: Partial<Record<PaymentMethodConfiguration["code"], Array<{ key: string; label: string }>>> = {
  bkash: [{ key: "username", label: "Username" }, { key: "password", label: "Password" }, { key: "appKey", label: "App key" }, { key: "appSecret", label: "App secret" }, { key: "webhookSecret", label: "Webhook secret" }],
  nagad: [{ key: "merchantId", label: "Merchant ID" }, { key: "merchantPrivateKey", label: "Merchant private key" }, { key: "providerPublicKey", label: "Provider public key" }, { key: "webhookSecret", label: "Webhook secret" }],
  sslcommerz: [{ key: "storeId", label: "Store ID" }, { key: "storePassword", label: "Store password" }, { key: "webhookSecret", label: "Webhook secret" }],
  "other-gateway": [{ key: "apiKey", label: "API key" }, { key: "apiSecret", label: "API secret" }, { key: "webhookSecret", label: "Webhook secret" }],
};

export function AdminCheckoutSettingsPage() {
  const settings = useQuery({ queryKey: ["admin", "checkout-settings"], queryFn: adminCheckoutSettingsService.get });
  if (settings.isPending) return <div className="page-container py-16"><LoadingState label="Loading payment settings…" /></div>;
  if (settings.isError) return <div className="page-container py-16"><ErrorState message={getErrorMessage(settings.error)} onRetry={() => void settings.refetch()} /></div>;
  return <CheckoutSettingsEditor key={JSON.stringify(settings.data)} initial={settings.data} />;
}

function CheckoutSettingsEditor({ initial }: { initial: CheckoutSettings }) {
  const [draft, setDraft] = useState(initial);
  const [openCode, setOpenCode] = useState<PaymentMethodConfiguration["code"] | null>(null);
  const queryClient = useQueryClient();
  const toast = useToast();

  const mutation = useMutation({
    mutationFn: adminCheckoutSettingsService.update,
    onSuccess: async (saved) => {
      setDraft(saved);
      queryClient.setQueryData(["admin", "checkout-settings"], saved);
      await queryClient.invalidateQueries({ queryKey: ["checkout-options"] });
      toast("Payment settings saved.", "success");
    },
    onError: (error) => toast(getErrorMessage(error), "error"),
  });

  const updateMethod = (code: PaymentMethodConfiguration["code"], change: Partial<PaymentMethodConfiguration>) =>
    setDraft((current) => ({
      ...current,
      paymentMethods: current.paymentMethods.map((method) => (method.code === code ? { ...method, ...change } : method)),
    }));

  const activeCount = draft.paymentMethods.filter(({ active }) => active).length;

  return (
    <main className="page-container py-6 sm:py-9">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Payment methods</h1>
          <p className="mt-1 text-xs text-muted">{activeCount} active · tap any method to configure</p>
        </div>
        <Button disabled={mutation.isPending || activeCount === 0} onClick={() => mutation.mutate(draft)}>
          <Save className="size-4" />
          {mutation.isPending ? "Saving…" : "Save changes"}
        </Button>
      </div>

      {/* Guest Checkout Toggle */}
      <Card className="mb-5 flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/25 text-primary">
            <UserCheck className="size-5" />
          </span>
          <div>
            <p className="text-sm font-bold text-foreground">Guest checkout</p>
            <p className="text-xs text-muted">Allow customers to order without signing in</p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={draft.guestCheckoutEnabled}
          onClick={() => setDraft((current) => ({ ...current, guestCheckoutEnabled: !current.guestCheckoutEnabled }))}
          className={cn(
            "inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-xs font-bold transition",
            draft.guestCheckoutEnabled
              ? "border-success/40 bg-success/12 text-success"
              : "border-line bg-background text-muted",
          )}
        >
          <span className={cn("size-2 rounded-full", draft.guestCheckoutEnabled ? "bg-success" : "bg-muted")} />
          {draft.guestCheckoutEnabled ? "Enabled" : "Disabled"}
        </button>
      </Card>

      {/* Accordion List of Payment Methods */}
      <div className="grid gap-3">
        {draft.paymentMethods.map((method) => (
          <PaymentMethodAccordion
            key={method.code}
            method={method}
            open={openCode === method.code}
            onToggleOpen={() => setOpenCode((current) => (current === method.code ? null : method.code))}
            activeCount={activeCount}
            onChange={(change) => updateMethod(method.code, change)}
          />
        ))}
      </div>

      <div className="sticky bottom-3 z-20 mt-6 flex justify-end">
        <Button size="lg" className="shadow-lift" disabled={mutation.isPending || activeCount === 0} onClick={() => mutation.mutate(draft)}>
          <Save className="size-4" />
          {mutation.isPending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </main>
  );
}

function PaymentMethodAccordion({
  method,
  open,
  onToggleOpen,
  activeCount,
  onChange,
}: {
  method: PaymentMethodConfiguration;
  open: boolean;
  onToggleOpen: () => void;
  activeCount: number;
  onChange: (change: Partial<PaymentMethodConfiguration>) => void;
}) {
  const online = method.code !== "cash-on-delivery";
  const [showLimits, setShowLimits] = useState(false);
  const [showKeys, setShowKeys] = useState(false);

  const updateCredential = (key: string, value: string) =>
    onChange({ credentials: { ...(method.credentials ?? {}), [key]: value } });

  return (
    <Card className={cn("overflow-hidden transition", !method.active && !open && "opacity-75")}>
      {/* Accordion Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", method.active ? "bg-accent/25 text-primary" : "bg-background text-muted")}>
            {renderMethodIcon(method)}
          </span>
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-2">
              <span className="truncate font-bold text-foreground">{method.label}</span>
              <span className="rounded-full bg-background px-2 py-0.5 text-[11px] font-semibold text-muted">{formatFee(method)}</span>
              {online ? (
                <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", method.mode === "live" ? "bg-success/12 text-success" : "bg-warning/12 text-warning")}>
                  {method.mode === "live" ? "Live" : "Demo"}
                </span>
              ) : null}
            </span>
            <span className="block truncate text-xs text-muted">
              {method.kind === "manual-wallet" ? "Mobile wallet" : method.kind === "gateway" ? "Payment gateway" : "Pay on delivery"}
              {online && method.credentialsConfigured ? " · Keys saved" : ""}
            </span>
          </span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={method.active}
            aria-label={`${method.active ? "Disable" : "Enable"} ${method.label}`}
            disabled={method.active && activeCount === 1}
            onClick={() => onChange({ active: !method.active })}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition disabled:opacity-45",
              method.active
                ? "border-success/40 bg-success/12 text-success"
                : "border-line bg-background text-muted",
            )}
          >
            <span className={cn("size-2 rounded-full", method.active ? "bg-success" : "bg-muted")} />
            {method.active ? "On" : "Off"}
          </button>

          <button
            type="button"
            onClick={onToggleOpen}
            aria-label={`${open ? "Collapse" : "Expand"} ${method.label}`}
            className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-background hover:text-foreground"
          >
            <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
          </button>
        </div>
      </div>

      {/* Accordion Body */}
      {open ? (
        <div className="grid gap-4 border-t border-line bg-background/35 p-4 sm:p-5">
          {/* Core Settings */}
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              id={`${method.code}-title`}
              label="Display name"
              value={method.label}
              onChange={(event) => onChange({ label: event.target.value })}
              maxLength={80}
              required
            />
            {online ? (
              <Select
                id={`${method.code}-mode`}
                label="Mode"
                value={method.mode}
                onChange={(event) => onChange({ mode: event.target.value as "demo" | "live" })}
              >
                <option value="demo">Demo</option>
                <option value="live">Live</option>
              </Select>
            ) : null}
            <Select
              id={`${method.code}-charge-type`}
              label="Fee type"
              value={method.feeType}
              onChange={(event) => onChange({ feeType: event.target.value as PaymentMethodConfiguration["feeType"], feeValue: 0 })}
            >
              <option value="fixed">Fixed (৳)</option>
              <option value="percent">Percent (%)</option>
            </Select>
            <Input
              id={`${method.code}-charge`}
              label={method.feeType === "fixed" ? "Fee (৳)" : "Fee (%)"}
              type="number"
              min="0"
              max={method.feeType === "percent" ? "100" : undefined}
              step={method.feeType === "fixed" ? "0.01" : "1"}
              value={method.feeType === "fixed" ? moneyInput(method.feeValue) : method.feeValue}
              onChange={(event) =>
                onChange({
                  feeValue: method.feeType === "fixed" ? Math.round(Number(event.target.value) * 100) : Math.round(Number(event.target.value)),
                })
              }
            />
          </div>

          {/* Sub-accordion 1: Limits & Instructions */}
          <div className="rounded-xl border border-line bg-surface">
            <button
              type="button"
              onClick={() => setShowLimits((current) => !current)}
              aria-expanded={showLimits}
              className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-bold text-foreground"
            >
              <span className="flex items-center gap-2">
                <SlidersHorizontal className="size-3.5 text-primary" />
                Order limits &amp; customer note
              </span>
              <ChevronDown className={cn("size-4 text-muted transition-transform", showLimits && "rotate-180")} />
            </button>
            {showLimits ? (
              <div className="grid gap-3.5 border-t border-line p-4">
                <div className="grid gap-3.5 sm:grid-cols-3">
                  <Input
                    id={`${method.code}-minimum`}
                    label="Min order (৳)"
                    type="number"
                    min="0"
                    step="0.01"
                    value={moneyInput(method.minimumAmount)}
                    onChange={(event) => onChange({ minimumAmount: Math.round(Number(event.target.value) * 100) })}
                  />
                  <Input
                    id={`${method.code}-maximum`}
                    label="Max order (৳)"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="No limit"
                    value={moneyInput(method.maximumAmount)}
                    onChange={(event) => onChange({ maximumAmount: event.target.value ? Math.round(Number(event.target.value) * 100) : undefined })}
                  />
                  <Input
                    id={`${method.code}-maximum-charge`}
                    label="Max fee cap (৳)"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="No cap"
                    value={moneyInput(method.maximumCharge)}
                    onChange={(event) => onChange({ maximumCharge: event.target.value ? Math.round(Number(event.target.value) * 100) : undefined })}
                  />
                </div>
                <Textarea
                  id={`${method.code}-instructions`}
                  label="Checkout note (optional)"
                  placeholder="Shown to customers when they pick this payment method"
                  value={method.instructions ?? ""}
                  onChange={(event) => onChange({ instructions: event.target.value || undefined })}
                  maxLength={500}
                />
              </div>
            ) : null}
          </div>

          {/* Sub-accordion 2: API Credentials (online methods only) */}
          {online ? (
            <div className="rounded-xl border border-line bg-surface">
              <button
                type="button"
                onClick={() => setShowKeys((current) => !current)}
                aria-expanded={showKeys}
                className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-bold text-foreground"
              >
                <span className="flex items-center gap-2">
                  <KeyRound className="size-3.5 text-primary" />
                  API credentials
                  <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold", method.credentialsConfigured ? "bg-success/12 text-success" : "bg-warning/12 text-warning")}>
                    {method.credentialsConfigured ? "Saved" : "Not set"}
                  </span>
                </span>
                <ChevronDown className={cn("size-4 text-muted transition-transform", showKeys && "rotate-180")} />
              </button>
              {showKeys ? (
                <div className="grid gap-3.5 border-t border-line p-4">
                  <p className="text-xs text-muted">Encrypted on save. Leave blank to keep existing keys.</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(credentialFields[method.code] ?? []).map((field) => (
                      <Input
                        key={field.key}
                        id={`${method.code}-${field.key}`}
                        label={field.label}
                        type="password"
                        autoComplete="new-password"
                        value={method.credentials?.[field.key] ?? ""}
                        onChange={(event) => updateCredential(field.key, event.target.value)}
                        placeholder="••••••••"
                      />
                    ))}
                  </div>
                  {method.credentialsConfigured ? (
                    <Checkbox
                      label="Clear saved credentials on save"
                      checked={method.clearCredentials ?? false}
                      onCheckedChange={(checked) => onChange({ clearCredentials: checked === true, credentials: checked ? undefined : method.credentials })}
                    />
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
