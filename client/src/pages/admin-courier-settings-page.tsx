import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Box, KeyRound, PackageCheck, RefreshCw, Save, Search, ShieldAlert, Truck, XCircle } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, Input, Select } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { adminCourierService, type CourierConfiguration, type CourierProviderCode, type CourierShipment, type CourierStatus } from "@/services/admin-courier-service";
import { getErrorMessage } from "@/utils/get-error-message";

const credentialFields: Record<CourierProviderCode, Array<{ key: string; label: string }>> = {
  steadfast: [{ key: "apiKey", label: "API key" }, { key: "secretKey", label: "Secret key" }, { key: "merchantId", label: "Merchant ID" }, { key: "webhookSecret", label: "Webhook secret" }],
  pathao: [{ key: "apiKey", label: "Client / API key" }, { key: "secret", label: "Client secret" }, { key: "merchantId", label: "Merchant ID" }, { key: "storeId", label: "Store ID" }, { key: "webhookSecret", label: "Webhook secret" }],
  redx: [{ key: "apiKey", label: "Access token / API key" }, { key: "secret", label: "Secret (if issued)" }, { key: "merchantId", label: "Merchant ID" }, { key: "storeId", label: "Pickup store ID" }, { key: "webhookSecret", label: "Webhook secret" }],
  other: [{ key: "apiKey", label: "API key" }, { key: "secret", label: "API secret" }, { key: "merchantId", label: "Merchant ID" }, { key: "storeId", label: "Store ID" }, { key: "webhookSecret", label: "Webhook secret" }],
};

export function AdminCourierSettingsPage() {
  const configurations = useQuery({ queryKey: ["admin", "couriers"], queryFn: adminCourierService.configurations });
  if (configurations.isPending) return <div className="page-container py-16"><LoadingState label="Loading courier integrations…" /></div>;
  if (configurations.isError) return <div className="page-container py-16"><ErrorState message={getErrorMessage(configurations.error)} onRetry={() => void configurations.refetch()} /></div>;
  return <main className="page-container py-8 sm:py-12"><div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-primary">Fulfilment control</p><h1 className="type-heading mt-2">Courier integrations</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Configure providers without exposing secrets to the browser. Demo and live courier records are permanently distinguished.</p></div><Button asChild variant="outline"><Link to="/admin"><Truck className="size-4" />Admin home</Link></Button></div><div className="grid gap-5 lg:grid-cols-2">{configurations.data.map((configuration) => <CourierConfigurationCard key={configuration.code} initial={configuration} />)}</div><ShipmentConsole configurations={configurations.data} /></main>;
}

function CourierConfigurationCard({ initial }: { initial: CourierConfiguration }) {
  const [draft, setDraft] = useState(initial);
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [clearCredentials, setClearCredentials] = useState(false);
  const queryClient = useQueryClient();
  const toast = useToast();
  const mutation = useMutation({
    mutationFn: () => adminCourierService.updateConfiguration(draft.code, {
      name: draft.name, enabled: draft.enabled, environment: draft.environment,
      ...(draft.baseUrl?.trim() ? { baseUrl: draft.baseUrl.trim() } : {}),
      ...(draft.trackingUrlTemplate?.trim() ? { trackingUrlTemplate: draft.trackingUrlTemplate.trim() } : {}),
      ...(Object.values(credentials).some((value) => value.trim()) ? { credentials } : {}),
      ...(clearCredentials ? { clearCredentials: true } : {}),
    }),
    onSuccess: (saved) => {
      setDraft(saved); setCredentials({}); setClearCredentials(false);
      queryClient.setQueryData<CourierConfiguration[]>(["admin", "couriers"], (current) => current?.map((item) => item.code === saved.code ? saved : item));
      toast(`${saved.name} settings saved.`, "success");
    },
    onError: (error) => toast(getErrorMessage(error), "error"),
  });
  return <Card className="p-5 sm:p-6"><div className="flex items-start justify-between gap-4"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-card bg-accent/30 text-primary"><Truck className="size-5" /></span><div><h2 className="font-semibold">{initial.name}</h2><p className="text-xs uppercase tracking-[.12em] text-muted">{initial.code}</p></div></div><Checkbox label="Enabled" checked={draft.enabled} onCheckedChange={(checked) => setDraft((current) => ({ ...current, enabled: checked === true }))} /></div><div className="mt-5 grid gap-4 sm:grid-cols-2"><Input id={`${draft.code}-name`} label="Admin title" value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} required /><Select id={`${draft.code}-environment`} label="Environment" value={draft.environment} onChange={(event) => setDraft((current) => ({ ...current, environment: event.target.value as "demo" | "live" }))}><option value="demo">Demo courier</option><option value="live">Live courier</option></Select><Input id={`${draft.code}-base-url`} label="Base URL (optional)" type="url" className="sm:col-span-2" placeholder="https://provider.example/api" value={draft.baseUrl ?? ""} onChange={(event) => setDraft((current) => ({ ...current, baseUrl: event.target.value }))} /><Input id={`${draft.code}-tracking-url`} label="Tracking URL template (optional)" type="url" className="sm:col-span-2" placeholder="https://provider.example/track/{trackingNumber}" value={draft.trackingUrlTemplate ?? ""} onChange={(event) => setDraft((current) => ({ ...current, trackingUrlTemplate: event.target.value }))} /></div>{draft.environment === "live" ? <div className="mt-5 rounded-card border border-warning/25 bg-warning/10 p-4"><div className="flex gap-2"><ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" /><div><p className="text-sm font-semibold text-warning">Live adapter locked</p><p className="mt-1 text-xs leading-5 text-muted">{draft.liveAdapter.reason} Saving live mode never makes demo results look verified.</p></div></div></div> : <div className="mt-5 rounded-card border border-line bg-background/60 p-4 text-sm text-muted"><strong className="text-foreground">DEMO COURIER:</strong> shipment IDs and tracking updates are simulated and visibly labeled.</div>}<div className="mt-5 rounded-card border border-line bg-background/60 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><KeyRound className="size-4 text-primary" /><p className="text-sm font-semibold">Encrypted write-only credentials</p></div><Badge tone={draft.credentialsConfigured ? "success" : "warning"}>{draft.credentialsConfigured ? "Configured" : "Not configured"}</Badge></div><p className="mt-2 text-xs leading-5 text-muted">Blank fields preserve stored values. Any entered field replaces the complete encrypted credential bundle.</p><div className="mt-4 grid gap-3 sm:grid-cols-2">{credentialFields[draft.code].map((field) => <Input key={field.key} id={`${draft.code}-${field.key}`} label={field.label} type="password" autoComplete="new-password" value={credentials[field.key] ?? ""} onChange={(event) => setCredentials((current) => ({ ...current, [field.key]: event.target.value }))} placeholder="Leave blank to preserve" />)}</div>{draft.credentialsConfigured ? <div className="mt-3"><Checkbox label="Clear stored credentials when saved" checked={clearCredentials} onCheckedChange={(checked) => { setClearCredentials(checked === true); if (checked) setCredentials({}); }} /></div> : null}</div><Button className="mt-5 w-full" disabled={mutation.isPending} onClick={() => mutation.mutate()}><Save className="size-4" />{mutation.isPending ? "Saving…" : `Save ${draft.name}`}</Button></Card>;
}

function ShipmentConsole({ configurations }: { configurations: CourierConfiguration[] }) {
  const active = configurations.filter((configuration) => configuration.enabled);
  const [orderNumber, setOrderNumber] = useState("");
  const [provider, setProvider] = useState<CourierProviderCode>(active[0]?.code ?? "steadfast");
  const [shipment, setShipment] = useState<CourierShipment>();
  const toast = useToast();
  const lookup = useMutation({ mutationFn: () => adminCourierService.shipmentForOrder(orderNumber), onSuccess: setShipment, onError: (error) => { setShipment(undefined); toast(getErrorMessage(error), "error"); } });
  const create = useMutation({ mutationFn: () => adminCourierService.createShipment(orderNumber, provider, `courier_${crypto.randomUUID().replaceAll("-", "")}`), onSuccess: (result) => { setShipment(result.shipment); toast(result.duplicate ? "Existing shipment returned safely." : "Courier shipment created.", "success"); }, onError: (error) => toast(getErrorMessage(error), "error") });
  const action = useMutation({ mutationFn: async ({ kind, status }: { kind: "refresh" | "cancel" | "status"; status?: CourierStatus }) => {
    if (!shipment) throw new Error("Load a shipment first.");
    if (kind === "refresh") return adminCourierService.refreshShipment(shipment.id);
    if (kind === "cancel") return (await adminCourierService.cancelShipment(shipment.id)).shipment;
    return adminCourierService.demoStatus(shipment.id, status!);
  }, onSuccess: (saved) => { setShipment(saved); toast("Shipment updated.", "success"); }, onError: (error) => toast(getErrorMessage(error), "error") });
  const busy = lookup.isPending || create.isPending || action.isPending;
  return <Card className="mt-8 overflow-hidden"><div className="border-b border-line p-5 sm:p-7"><div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-card bg-accent/30 text-primary"><Box className="size-5" /></span><div><h2 className="type-product">Shipment console</h2><p className="mt-1 text-sm text-muted">Create once, then refresh, cancel, or simulate the next demo milestone.</p></div></div><div className="mt-5 grid gap-3 sm:grid-cols-[1fr_12rem_auto_auto]"><Input id="courier-order-number" label="Order number" value={orderNumber} onChange={(event) => setOrderNumber(event.target.value.toUpperCase())} placeholder="NT-20261022-AB12CD34" /><Select id="courier-provider" label="Courier" value={provider} onChange={(event) => setProvider(event.target.value as CourierProviderCode)} disabled={!active.length}>{active.length ? active.map((item) => <option key={item.code} value={item.code}>{item.name} · {item.environment}</option>) : <option value="steadfast">Enable a courier first</option>}</Select><Button className="self-end" variant="outline" disabled={busy || !orderNumber} onClick={() => lookup.mutate()}><Search className="size-4" />Find</Button><Button className="self-end" disabled={busy || !orderNumber || !active.length} onClick={() => create.mutate()}><PackageCheck className="size-4" />Create</Button></div></div>{shipment ? <div className="p-5 sm:p-7"><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div><div className="flex flex-wrap items-center gap-2"><h3 className="text-xl font-semibold capitalize">{shipment.status.replaceAll("-", " ")}</h3><Badge tone={shipment.demo ? "warning" : "success"}>{shipment.demo ? "DEMO COURIER" : "LIVE COURIER"}</Badge></div><p className="mt-2 text-sm text-muted">{shipment.courier} · <span className="font-mono">{shipment.trackingNumber ?? "Reference pending"}</span></p><p className="mt-1 text-xs text-muted">Last update {new Date(shipment.lastUpdate).toLocaleString("en-BD")}</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={() => action.mutate({ kind: "refresh" })}><RefreshCw className="size-4" />Refresh</Button><Button variant="outline" disabled={busy || ["delivered", "returned", "cancelled"].includes(shipment.status)} onClick={() => action.mutate({ kind: "cancel" })}><XCircle className="size-4" />Cancel</Button></div></div>{shipment.demo ? <div className="mt-5"><Select id="demo-shipment-status" label="Advance demo status" value={shipment.status} disabled={busy || ["delivered", "returned", "cancelled"].includes(shipment.status)} onChange={(event) => action.mutate({ kind: "status", status: event.target.value as CourierStatus })}>{["shipment-created", "picked-up", "in-transit", "out-for-delivery", "delivered", "returned", "cancelled"].map((status) => <option key={status} value={status}>{status.replaceAll("-", " ")}</option>)}</Select></div> : null}<ol className="mt-6 grid gap-3">{shipment.history.map((event, index) => <li key={`${event.at}-${index}`} className="flex gap-3 rounded-card border border-line bg-background p-3"><span className="mt-1 size-2 shrink-0 rounded-full bg-primary" /><div><p className="text-sm font-semibold capitalize">{event.status.replaceAll("-", " ")}</p><p className="mt-1 text-xs text-muted">{new Date(event.at).toLocaleString("en-BD")}{event.note ? ` · ${event.note}` : ""}</p></div></li>)}</ol></div> : <div className="p-8 text-center text-sm text-muted">Load an order to manage its shipment. Creating twice returns the same stored shipment.</div>}</Card>;
}

