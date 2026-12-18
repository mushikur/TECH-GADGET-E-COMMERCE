import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Box, ChevronDown, Globe, KeyRound, PackageCheck, RefreshCw, Save, Search, ShieldAlert, Truck, XCircle } from "lucide-react";
import { useState } from "react";

import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, Input, Select } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { adminCourierService, type CourierConfiguration, type CourierProviderCode, type CourierShipment, type CourierStatus } from "@/services/admin-courier-service";
import { getErrorMessage } from "@/utils/get-error-message";

const credentialFields: Record<CourierProviderCode, Array<{ key: string; label: string }>> = {
  steadfast: [{ key: "apiKey", label: "API key" }, { key: "secretKey", label: "Secret key" }, { key: "merchantId", label: "Merchant ID" }, { key: "webhookSecret", label: "Webhook secret" }],
  pathao: [{ key: "apiKey", label: "Client / API key" }, { key: "secret", label: "Client secret" }, { key: "merchantId", label: "Merchant ID" }, { key: "storeId", label: "Store ID" }, { key: "webhookSecret", label: "Webhook secret" }],
  redx: [{ key: "apiKey", label: "Access token / API key" }, { key: "secret", label: "Secret (if issued)" }, { key: "merchantId", label: "Merchant ID" }, { key: "storeId", label: "Pickup store ID" }, { key: "webhookSecret", label: "Webhook secret" }],
  other: [{ key: "apiKey", label: "API key" }, { key: "secret", label: "API secret" }, { key: "merchantId", label: "Merchant ID" }, { key: "storeId", label: "Store ID" }, { key: "webhookSecret", label: "Webhook secret" }],
};

export function AdminCourierSettingsPage() {
  const [openCode, setOpenCode] = useState<CourierProviderCode | null>(null);
  const configurations = useQuery({ queryKey: ["admin", "couriers"], queryFn: adminCourierService.configurations });

  if (configurations.isPending) return <div className="page-container py-16"><LoadingState label="Loading couriers…" /></div>;
  if (configurations.isError) return <div className="page-container py-16"><ErrorState message={getErrorMessage(configurations.error)} onRetry={() => void configurations.refetch()} /></div>;

  const activeCount = configurations.data.filter((item) => item.enabled).length;

  return (
    <main className="page-container py-6 sm:py-9">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Couriers</h1>
        <p className="mt-1 text-xs text-muted">{activeCount} active · tap any courier to configure</p>
      </div>

      <div className="grid gap-3">
        {configurations.data.map((configuration) => (
          <CourierAccordion
            key={configuration.code}
            initial={configuration}
            open={openCode === configuration.code}
            onToggleOpen={() => setOpenCode((current) => (current === configuration.code ? null : configuration.code))}
          />
        ))}
      </div>

      <ShipmentConsole configurations={configurations.data} />
    </main>
  );
}

function CourierAccordion({
  initial,
  open,
  onToggleOpen,
}: {
  initial: CourierConfiguration;
  open: boolean;
  onToggleOpen: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [clearCredentials, setClearCredentials] = useState(false);
  const [showUrls, setShowUrls] = useState(false);
  const [showKeys, setShowKeys] = useState(false);
  const queryClient = useQueryClient();
  const toast = useToast();

  const mutation = useMutation({
    mutationFn: (overrideEnabled?: boolean) =>
      adminCourierService.updateConfiguration(draft.code, {
        name: draft.name,
        enabled: overrideEnabled ?? draft.enabled,
        environment: draft.environment,
        ...(draft.baseUrl?.trim() ? { baseUrl: draft.baseUrl.trim() } : {}),
        ...(draft.trackingUrlTemplate?.trim() ? { trackingUrlTemplate: draft.trackingUrlTemplate.trim() } : {}),
        ...(overrideEnabled === undefined && Object.values(credentials).some((value) => value.trim()) ? { credentials } : {}),
        ...(overrideEnabled === undefined && clearCredentials ? { clearCredentials: true } : {}),
      }),
    onSuccess: (saved) => {
      setDraft(saved);
      setCredentials({});
      setClearCredentials(false);
      queryClient.setQueryData<CourierConfiguration[]>(["admin", "couriers"], (current) =>
        current?.map((item) => (item.code === saved.code ? saved : item)),
      );
      toast(`${saved.name} saved.`, "success");
    },
    onError: (error) => toast(getErrorMessage(error), "error"),
  });

  const toggleEnabled = () => {
    const next = !draft.enabled;
    setDraft((current) => ({ ...current, enabled: next }));
    mutation.mutate(next);
  };

  return (
    <Card className={cn("overflow-hidden transition", !draft.enabled && !open && "opacity-75")}>
      {/* Accordion Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", draft.enabled ? "bg-accent/25 text-primary" : "bg-background text-muted")}>
            <Truck className="size-5" />
          </span>
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-2">
              <span className="truncate font-bold text-foreground">{draft.name}</span>
              <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", draft.environment === "live" ? "bg-success/12 text-success" : "bg-warning/12 text-warning")}>
                {draft.environment === "live" ? "Live" : "Demo"}
              </span>
            </span>
            <span className="block truncate text-xs uppercase tracking-[.08em] text-muted">
              {draft.code}
              {draft.credentialsConfigured ? " · Keys saved" : ""}
            </span>
          </span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={draft.enabled}
            aria-label={`${draft.enabled ? "Disable" : "Enable"} ${draft.name}`}
            disabled={mutation.isPending}
            onClick={toggleEnabled}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition disabled:opacity-45",
              draft.enabled
                ? "border-success/40 bg-success/12 text-success"
                : "border-line bg-background text-muted",
            )}
          >
            <span className={cn("size-2 rounded-full", draft.enabled ? "bg-success" : "bg-muted")} />
            {draft.enabled ? "On" : "Off"}
          </button>

          <button
            type="button"
            onClick={onToggleOpen}
            aria-label={`${open ? "Collapse" : "Expand"} ${draft.name}`}
            className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-background hover:text-foreground"
          >
            <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
          </button>
        </div>
      </div>

      {/* Accordion Body */}
      {open ? (
        <div className="grid gap-4 border-t border-line bg-background/35 p-4 sm:p-5">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Input
              id={`${draft.code}-name`}
              label="Display name"
              value={draft.name}
              onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
              required
            />
            <Select
              id={`${draft.code}-environment`}
              label="Mode"
              value={draft.environment}
              onChange={(event) => setDraft((current) => ({ ...current, environment: event.target.value as "demo" | "live" }))}
            >
              <option value="demo">Demo</option>
              <option value="live">Live</option>
            </Select>
          </div>

          {draft.environment === "live" ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-warning/25 bg-warning/10 p-3 text-xs leading-5 text-muted">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" />
              <span><strong className="text-warning">Live adapter:</strong> {draft.liveAdapter.reason}</span>
            </div>
          ) : null}

          {/* Sub-accordion 1: API & Tracking URLs */}
          <div className="rounded-xl border border-line bg-surface">
            <button
              type="button"
              onClick={() => setShowUrls((current) => !current)}
              aria-expanded={showUrls}
              className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-bold text-foreground"
            >
              <span className="flex items-center gap-2">
                <Globe className="size-3.5 text-primary" />
                API &amp; tracking URLs
              </span>
              <ChevronDown className={cn("size-4 text-muted transition-transform", showUrls && "rotate-180")} />
            </button>
            {showUrls ? (
              <div className="grid gap-3.5 border-t border-line p-4">
                <Input
                  id={`${draft.code}-base-url`}
                  label="Base URL (optional)"
                  type="url"
                  placeholder="https://provider.example/api"
                  value={draft.baseUrl ?? ""}
                  onChange={(event) => setDraft((current) => ({ ...current, baseUrl: event.target.value }))}
                />
                <Input
                  id={`${draft.code}-tracking-url`}
                  label="Tracking URL template (optional)"
                  type="url"
                  placeholder="https://provider.example/track/{trackingNumber}"
                  value={draft.trackingUrlTemplate ?? ""}
                  onChange={(event) => setDraft((current) => ({ ...current, trackingUrlTemplate: event.target.value }))}
                />
              </div>
            ) : null}
          </div>

          {/* Sub-accordion 2: API Credentials */}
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
                <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold", draft.credentialsConfigured ? "bg-success/12 text-success" : "bg-warning/12 text-warning")}>
                  {draft.credentialsConfigured ? "Saved" : "Not set"}
                </span>
              </span>
              <ChevronDown className={cn("size-4 text-muted transition-transform", showKeys && "rotate-180")} />
            </button>
            {showKeys ? (
              <div className="grid gap-3.5 border-t border-line p-4">
                <p className="text-xs text-muted">Encrypted on save. Leave blank to keep existing keys.</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {credentialFields[draft.code].map((field) => (
                    <Input
                      key={field.key}
                      id={`${draft.code}-${field.key}`}
                      label={field.label}
                      type="password"
                      autoComplete="new-password"
                      value={credentials[field.key] ?? ""}
                      onChange={(event) => setCredentials((current) => ({ ...current, [field.key]: event.target.value }))}
                      placeholder="••••••••"
                    />
                  ))}
                </div>
                {draft.credentialsConfigured ? (
                  <Checkbox
                    label="Clear saved credentials on save"
                    checked={clearCredentials}
                    onCheckedChange={(checked) => {
                      setClearCredentials(checked === true);
                      if (checked) setCredentials({});
                    }}
                  />
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="flex justify-end">
            <Button disabled={mutation.isPending} onClick={() => mutation.mutate(undefined)}>
              <Save className="size-4" />
              {mutation.isPending ? "Saving…" : `Save ${draft.name}`}
            </Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

function ShipmentConsole({ configurations }: { configurations: CourierConfiguration[] }) {
  const active = configurations.filter((configuration) => configuration.enabled);
  const [open, setOpen] = useState(false);
  const [orderNumber, setOrderNumber] = useState("");
  const [provider, setProvider] = useState<CourierProviderCode>(active[0]?.code ?? "steadfast");
  const [shipment, setShipment] = useState<CourierShipment>();
  const toast = useToast();

  const lookup = useMutation({
    mutationFn: () => adminCourierService.shipmentForOrder(orderNumber),
    onSuccess: setShipment,
    onError: (error) => {
      setShipment(undefined);
      toast(getErrorMessage(error), "error");
    },
  });
  const create = useMutation({
    mutationFn: () => adminCourierService.createShipment(orderNumber, provider, `courier_${crypto.randomUUID().replaceAll("-", "")}`),
    onSuccess: (result) => {
      setShipment(result.shipment);
      toast(result.duplicate ? "Existing shipment returned." : "Shipment created.", "success");
    },
    onError: (error) => toast(getErrorMessage(error), "error"),
  });
  const action = useMutation({
    mutationFn: async ({ kind, status }: { kind: "refresh" | "cancel" | "status"; status?: CourierStatus }) => {
      if (!shipment) throw new Error("Load a shipment first.");
      if (kind === "refresh") return adminCourierService.refreshShipment(shipment.id);
      if (kind === "cancel") return (await adminCourierService.cancelShipment(shipment.id)).shipment;
      return adminCourierService.demoStatus(shipment.id, status!);
    },
    onSuccess: (saved) => {
      setShipment(saved);
      toast("Shipment updated.", "success");
    },
    onError: (error) => toast(getErrorMessage(error), "error"),
  });

  const busy = lookup.isPending || create.isPending || action.isPending;

  return (
    <Card className="mt-6 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 p-4 text-left transition hover:bg-background/60 sm:px-5"
      >
        <span className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/25 text-primary"><Box className="size-5" /></span>
          <span>
            <span className="block font-bold text-foreground">Shipment lookup &amp; create</span>
            <span className="block text-xs text-muted">Find, book, or track an order shipment</span>
          </span>
        </span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted transition-transform", open && "rotate-180")} />
      </button>

      {open ? (
        <div className="border-t border-line p-4 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-[1fr_12rem_auto_auto]">
            <Input
              id="courier-order-number"
              label="Order number"
              value={orderNumber}
              onChange={(event) => setOrderNumber(event.target.value.toUpperCase())}
              placeholder="NT-20261022-AB12CD34"
            />
            <Select
              id="courier-provider"
              label="Courier"
              value={provider}
              onChange={(event) => setProvider(event.target.value as CourierProviderCode)}
              disabled={!active.length}
            >
              {active.length
                ? active.map((item) => <option key={item.code} value={item.code}>{item.name} · {item.environment}</option>)
                : <option value="steadfast">Enable a courier first</option>}
            </Select>
            <Button className="self-end" variant="outline" disabled={busy || !orderNumber} onClick={() => lookup.mutate()}>
              <Search className="size-4" />Find
            </Button>
            <Button className="self-end" disabled={busy || !orderNumber || !active.length} onClick={() => create.mutate()}>
              <PackageCheck className="size-4" />Create
            </Button>
          </div>

          {shipment ? (
            <div className="mt-5 border-t border-line pt-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-bold capitalize">{shipment.status.replaceAll("-", " ")}</h3>
                    <Badge tone={shipment.demo ? "warning" : "success"}>{shipment.demo ? "DEMO" : "LIVE"}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted">{shipment.courier} · <span className="font-mono">{shipment.trackingNumber ?? "Pending"}</span></p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => action.mutate({ kind: "refresh" })}><RefreshCw className="size-3.5" />Refresh</Button>
                  <Button size="sm" variant="outline" disabled={busy || ["delivered", "returned", "cancelled"].includes(shipment.status)} onClick={() => action.mutate({ kind: "cancel" })}><XCircle className="size-3.5" />Cancel</Button>
                </div>
              </div>
              {shipment.demo ? (
                <div className="mt-4">
                  <Select
                    id="demo-shipment-status"
                    label="Simulate status"
                    value={shipment.status}
                    disabled={busy || ["delivered", "returned", "cancelled"].includes(shipment.status)}
                    onChange={(event) => action.mutate({ kind: "status", status: event.target.value as CourierStatus })}
                  >
                    {["shipment-created", "picked-up", "in-transit", "out-for-delivery", "delivered", "returned", "cancelled"].map((status) => (
                      <option key={status} value={status}>{status.replaceAll("-", " ")}</option>
                    ))}
                  </Select>
                </div>
              ) : null}
              <ol className="mt-4 grid gap-2">
                {shipment.history.map((event, index) => (
                  <li key={`${event.at}-${index}`} className="flex gap-2.5 rounded-xl border border-line bg-background p-3">
                    <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />
                    <div>
                      <p className="text-xs font-bold capitalize">{event.status.replaceAll("-", " ")}</p>
                      <p className="text-[11px] text-muted">{new Date(event.at).toLocaleString("en-BD")}{event.note ? ` · ${event.note}` : ""}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
