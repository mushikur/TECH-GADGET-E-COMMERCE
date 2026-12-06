import { isDhakaDistrictRule, type CheckoutDeliveryArea } from "@tech-commerce/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPinned, Pencil, Plus, Save, Trash2, Truck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";

import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/form-controls";
import { formatMoney } from "@/lib/money";
import { deliveryService, type DeliveryLocationRecord, type DeliveryRulePayload, type DeliveryRuleRecord, type DeliveryZoneRecord } from "@/services/delivery-service";
import { getErrorMessage } from "@/utils/get-error-message";

const refId = (value?: string | { _id?: string; id?: string }) => typeof value === "string" ? value : value?._id ?? value?.id ?? "";
const checked = (data: FormData, name: string) => data.get(name) === "on";
const text = (data: FormData, name: string) => String(data.get(name) ?? "").trim();
const minor = (value: string) => Math.round(Number(value || 0) * 100);

function parseBrackets(value: string) {
  if (!value.trim()) return [];
  return value.split(/\r?\n/).filter(Boolean).map((line) => {
    const [range, charge] = line.split("=").map((item) => item?.trim());
    const [minimum, maximum] = (range ?? "").split("-").map((item) => item.trim());
    if (!minimum || !charge || Number.isNaN(Number(minimum)) || Number.isNaN(Number(charge))) throw new Error("Use one weight range per line, for example 0-1000=50.");
    return { minWeightGrams: Number(minimum), ...(maximum ? { maxWeightGrams: Number(maximum) } : {}), additionalFee: minor(charge) };
  });
}

export function AdminDeliverySettingsPage() {
  const queryClient = useQueryClient();
  const settings = useQuery({ queryKey: ["admin-delivery-settings"], queryFn: deliveryService.adminSettings });
  const [editingZone, setEditingZone] = useState<DeliveryZoneRecord>();
  const [editingLocation, setEditingLocation] = useState<DeliveryLocationRecord>();
  const [editingRule, setEditingRule] = useState<DeliveryRuleRecord>();
  const [scope, setScope] = useState<DeliveryRulePayload["scope"]>("default");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-delivery-settings"] }),
      queryClient.invalidateQueries({ queryKey: ["delivery-locations"] }),
      queryClient.invalidateQueries({ queryKey: ["checkout-quote"] }),
      queryClient.invalidateQueries({ queryKey: ["checkout-options"] }),
    ]);
  };
  const run = async (operation: () => Promise<unknown>, success: string) => { setBusy(true); setMessage(""); try { await operation(); await refresh(); setMessage(success); } catch (error) { setMessage(getErrorMessage(error)); } finally { setBusy(false); } };

  const saveZone = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const data = new FormData(event.currentTarget); const description = text(data, "description"); const payload = { name: text(data, "name"), code: text(data, "code").toUpperCase(), ...(description ? { description } : {}), active: checked(data, "active") }; void run(() => editingZone ? deliveryService.updateZone(editingZone.id, payload) : deliveryService.createZone(payload), editingZone ? "Zone updated." : "Zone created."); setEditingZone(undefined); };
  const saveLocation = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const data = new FormData(event.currentTarget); const area = text(data, "area"); const zone = text(data, "zone"); const payload = { code: text(data, "code").toUpperCase(), label: text(data, "label"), division: text(data, "division"), district: text(data, "district"), ...(area ? { area } : {}), ...(zone ? { zone } : {}), active: checked(data, "active") }; void run(() => editingLocation ? deliveryService.updateLocation(editingLocation.id, payload) : deliveryService.createLocation(payload), editingLocation ? "Location updated." : "Location created."); setEditingLocation(undefined); };
  const saveRule = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const data = new FormData(event.currentTarget); try { const free = text(data, "freeAbove"); const zone = text(data, "zone"); const division = text(data, "division"); const district = text(data, "district"); const area = text(data, "area"); const payload: DeliveryRulePayload = { name: text(data, "name"), scope, ...(zone ? { zone } : {}), ...(division ? { division } : {}), ...(district ? { district } : {}), ...(area ? { area } : {}), fee: minor(text(data, "fee")), ...(free ? { freeAbove: minor(free) } : {}), weightBrackets: parseBrackets(text(data, "weightBrackets")), etaMinDays: Number(text(data, "etaMinDays")), etaMaxDays: Number(text(data, "etaMaxDays")), active: checked(data, "active") }; void run(() => editingRule ? deliveryService.updateRule(editingRule.id, payload) : deliveryService.createRule(payload), editingRule ? "Rule updated." : "Rule created."); setEditingRule(undefined); } catch (error) { setMessage(getErrorMessage(error)); } };

  const remove = (kind: "zone" | "location" | "rule", id: string) => { if (!window.confirm(`Delete this delivery ${kind}? Historical order snapshots will remain unchanged.`)) return; const operation = kind === "zone" ? deliveryService.deleteZone(id) : kind === "location" ? deliveryService.deleteLocation(id) : deliveryService.deleteRule(id); void run(() => operation, `${kind[0]!.toUpperCase()}${kind.slice(1)} deleted.`); };
  if (settings.isPending) return <main className="page-container py-16"><LoadingState label="Loading delivery settings…" /></main>;
  if (settings.isError) return <main className="page-container py-16"><ErrorState message={getErrorMessage(settings.error)} onRetry={() => void settings.refetch()} /></main>;
  const { zones, locations, rules } = settings.data;
  const rates = [
    { area: "inside-dhaka", label: "Inside Dhaka", rule: rules.find(isDhakaDistrictRule) },
    { area: "outside-dhaka", label: "Outside Dhaka", rule: rules.find((rule) => rule.scope === "default") },
  ] as const;

  const saveCheckoutRate = (event: FormEvent<HTMLFormElement>, area: CheckoutDeliveryArea) => {
    event.preventDefault();
    const inside = area === "inside-dhaka";
    const rate = rates.find((item) => item.area === area)!;
    const existing = rate.rule;
    const payload: DeliveryRulePayload = {
      name: existing?.name ?? `${rate.label} delivery`,
      scope: inside ? "district" : "default",
      ...(inside ? { division: existing?.division ?? "Dhaka", district: existing?.district ?? "Dhaka" } : {}),
      fee: minor(text(new FormData(event.currentTarget), "fee")),
      ...(existing?.freeAbove !== undefined ? { freeAbove: existing.freeAbove } : {}),
      weightBrackets: existing?.weightBrackets ?? [],
      etaMinDays: existing?.etaMinDays ?? (inside ? 1 : 2),
      etaMaxDays: existing?.etaMaxDays ?? (inside ? 3 : 5),
      active: true,
    };
    void run(() => existing ? deliveryService.updateRule(existing.id, payload) : deliveryService.createRule(payload),
      `${rate.label} delivery charge saved.`);
  };

  return <main className="page-container py-8 sm:py-12">
    <Link to="/admin" className="text-sm font-semibold text-muted hover:text-foreground">← Admin</Link>
    <div className="mt-4"><p className="text-xs font-bold uppercase tracking-[.18em] text-primary">Fulfilment control</p><h1 className="type-heading mt-2">Delivery settings</h1><p className="mt-2 max-w-2xl text-sm text-muted">Set the two delivery charges for checkout and manage detailed delivery rules.</p></div>
    {message ? <p role="status" className="mt-5 rounded-card border border-line bg-surface p-3 text-sm">{message}</p> : null}
    <div className="mt-8 grid gap-6">
      <Card className="p-5 sm:p-7">
        <h2 className="text-xl font-semibold">Checkout delivery charges</h2>
        <p className="mt-1 text-sm text-muted">Customers choose one area and pay its fixed charge. Until you set an inside Dhaka rate, checkout uses the outside Dhaka rate for both areas.</p>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {rates.map(({ area, label, rule }) => <form key={`${area}:${rule?.id}:${rule?.fee}`} onSubmit={(event) => saveCheckoutRate(event, area)} className="grid gap-3 rounded-card border border-line p-4">
            <Input required name="fee" label={`${label} (BDT)`} type="number" inputMode="decimal" min="0" max="1000000" step="0.01" defaultValue={rule ? rule.fee / 100 : ""} />
            <Button type="submit" className="w-fit" disabled={busy}><Save className="size-4" aria-hidden="true" />Save {label.toLowerCase()} rate</Button>
          </form>)}
        </div>
      </Card>
      <Card className="p-5 sm:p-7"><div className="flex items-center gap-3"><Truck className="size-5 text-primary" /><h2 className="text-xl font-semibold">Zones</h2></div><form key={editingZone?.id ?? "new-zone"} onSubmit={saveZone} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><Input required name="name" label="Name" defaultValue={editingZone?.name} placeholder="Inside Dhaka" /><Input required name="code" label="Code" defaultValue={editingZone?.code} placeholder="DHAKA-CITY" /><Input name="description" label="Description" defaultValue={editingZone?.description} /><div className="flex items-end gap-2"><Checkbox name="active" label="Active" defaultChecked={editingZone?.active ?? true} /><Button type="submit" disabled={busy}>{editingZone ? <Save className="size-4" /> : <Plus className="size-4" />}{editingZone ? "Update" : "Add zone"}</Button></div></form><div className="mt-6 grid gap-2">{zones.map((zone) => <div key={zone.id} className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line p-3"><div><p className="font-semibold">{zone.name} <span className="text-xs text-muted">{zone.code}</span></p><p className="text-xs text-muted">{zone.active ? "Active" : "Disabled"}</p></div><div className="flex gap-2"><Button size="sm" variant="ghost" onClick={() => setEditingZone(zone)}><Pencil className="size-4" />Edit</Button><Button size="sm" variant="ghost" onClick={() => remove("zone", zone.id)}><Trash2 className="size-4" />Delete</Button></div></div>)}</div></Card>
      <Card className="p-5 sm:p-7"><div className="flex items-center gap-3"><MapPinned className="size-5 text-primary" /><h2 className="text-xl font-semibold">Searchable locations</h2></div><form key={editingLocation?.id ?? "new-location"} onSubmit={saveLocation} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><Input required name="label" label="Customer label" defaultValue={editingLocation?.label} placeholder="Dhanmondi, Dhaka" /><Input required name="code" label="Code" defaultValue={editingLocation?.code} placeholder="DHAKA-DHANMONDI" /><Input required name="division" label="Division" defaultValue={editingLocation?.division} /><Input required name="district" label="District" defaultValue={editingLocation?.district} /><Input name="area" label="Area / Thana" defaultValue={editingLocation?.area} /><Select name="zone" label="Zone" defaultValue={refId(editingLocation?.zone)}><option value="">No zone</option>{zones.map((zone) => <option key={zone.id} value={zone.id}>{zone.name}</option>)}</Select><div className="flex items-center gap-3"><Checkbox name="active" label="Active" defaultChecked={editingLocation?.active ?? true} /><Button type="submit" disabled={busy}>{editingLocation ? "Update" : "Add location"}</Button></div></form><div className="mt-6 grid gap-2 md:grid-cols-2">{locations.map((location) => <div key={location.id} className="flex items-center justify-between gap-3 rounded-card border border-line p-3"><div className="min-w-0"><p className="truncate font-semibold">{location.label}</p><p className="truncate text-xs text-muted">{[location.area, location.district, location.division].filter(Boolean).join(", ")} · {location.active ? "Active" : "Disabled"}</p></div><div className="flex shrink-0"><Button size="sm" variant="ghost" aria-label={`Edit ${location.label}`} onClick={() => setEditingLocation(location)}><Pencil className="size-4" /></Button><Button size="sm" variant="ghost" aria-label={`Delete ${location.label}`} onClick={() => remove("location", location.id)}><Trash2 className="size-4" /></Button></div></div>)}</div></Card>
      <Card id="delivery-pricing-rules" className="scroll-mt-24 p-5 sm:p-7"><h2 className="text-xl font-semibold">Pricing rules</h2><p className="mt-1 text-sm text-muted">Detailed location rules can use district, area, zone, weight, and free delivery. The checkout rates above use the Dhaka district and default base fees.</p><form key={editingRule?.id ?? "new-rule"} onSubmit={saveRule} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><Input required name="name" label="Rule name" defaultValue={editingRule?.name} /><Select name="scope" label="Scope" value={scope} onChange={(event) => setScope(event.target.value as DeliveryRulePayload["scope"])}>{["default", "zone", "division", "district", "area"].map((value) => <option key={value} value={value}>{value}</option>)}</Select>{scope === "zone" ? <Select required name="zone" label="Zone" defaultValue={refId(editingRule?.zone)}><option value="">Choose zone</option>{zones.map((zone) => <option key={zone.id} value={zone.id}>{zone.name}</option>)}</Select> : null}{["division", "district", "area"].includes(scope) ? <Input required name="division" label="Division" defaultValue={editingRule?.division} /> : null}{["district", "area"].includes(scope) ? <Input required name="district" label="District" defaultValue={editingRule?.district} /> : null}{scope === "area" ? <Input required name="area" label="Area" defaultValue={editingRule?.area} /> : null}<Input required name="fee" type="number" step="0.01" label="Base fee (BDT)" defaultValue={(editingRule?.fee ?? 0) / 100} /><Input name="freeAbove" type="number" step="0.01" label="Free above (BDT)" defaultValue={editingRule?.freeAbove === undefined ? "" : editingRule.freeAbove / 100} /><Input required name="etaMinDays" type="number" label="ETA min days" defaultValue={editingRule?.etaMinDays ?? 1} /><Input required name="etaMaxDays" type="number" label="ETA max days" defaultValue={editingRule?.etaMaxDays ?? 3} /><Textarea name="weightBrackets" className="sm:col-span-2" label="Weight ranges" hint="One per line: 0-1000=0 or 1001-=80" defaultValue={editingRule?.weightBrackets.map((item) => `${item.minWeightGrams}-${item.maxWeightGrams ?? ""}=${item.additionalFee / 100}`).join("\n")} /><div className="flex items-center gap-3"><Checkbox name="active" label="Active" defaultChecked={editingRule?.active ?? true} /><Button type="submit" disabled={busy}>{editingRule ? "Update" : "Add rule"}</Button></div></form><div className="mt-6 overflow-x-auto"><table className="w-full min-w-[42rem] text-left text-sm"><thead className="text-muted"><tr><th className="p-3">Rule</th><th className="p-3">Scope</th><th className="p-3">Fee</th><th className="p-3">Free above</th><th className="p-3">Status</th><th className="p-3 text-right">Actions</th></tr></thead><tbody>{rules.map((rule) => <tr key={rule.id} className="border-t border-line"><td className="p-3 font-semibold">{rule.name}</td><td className="p-3 capitalize">{rule.scope}</td><td className="p-3">{formatMoney(rule.fee)}</td><td className="p-3">{rule.freeAbove === undefined ? "—" : formatMoney(rule.freeAbove)}</td><td className="p-3">{rule.active ? "Active" : "Disabled"}</td><td className="p-3"><div className="flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={() => { setEditingRule(rule); setScope(rule.scope); }}><Pencil className="size-4" />Edit</Button><Button size="sm" variant="ghost" onClick={() => remove("rule", rule.id)}><Trash2 className="size-4" />Delete</Button></div></td></tr>)}</tbody></table></div></Card>
    </div>
  </main>;
}
