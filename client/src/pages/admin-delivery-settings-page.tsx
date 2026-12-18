import { isDhakaDistrictRule, type CheckoutDeliveryArea } from "@tech-commerce/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, MapPin, MapPinned, Pencil, Plus, Save, SlidersHorizontal, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";

import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/money";
import { deliveryService, type DeliveryRulePayload, type DeliveryRuleRecord, type DeliveryZoneRecord } from "@/services/delivery-service";
import { getErrorMessage } from "@/utils/get-error-message";

const refId = (value?: string | { _id?: string; id?: string }) => (typeof value === "string" ? value : value?._id ?? value?.id ?? "");
const checked = (data: FormData, name: string) => data.get(name) === "on";
const text = (data: FormData, name: string) => String(data.get(name) ?? "").trim();
const minor = (value: string) => Math.round(Number(value || 0) * 100);

function parseBrackets(value: string) {
  if (!value.trim()) return [];
  return value.split(/\r?\n/).filter(Boolean).map((line) => {
    const [range, charge] = line.split("=").map((item) => item?.trim());
    const [minimum, maximum] = (range ?? "").split("-").map((item) => item.trim());
    if (!minimum || !charge || Number.isNaN(Number(minimum)) || Number.isNaN(Number(charge))) {
      throw new Error("Use one weight range per line, for example 0-1000=50.");
    }
    return { minWeightGrams: Number(minimum), ...(maximum ? { maxWeightGrams: Number(maximum) } : {}), additionalFee: minor(charge) };
  });
}

export function AdminDeliverySettingsPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const settings = useQuery({ queryKey: ["admin-delivery-settings"], queryFn: deliveryService.adminSettings });

  const [openSection, setOpenSection] = useState<"zones" | "rules" | null>(null);
  const [editingZone, setEditingZone] = useState<DeliveryZoneRecord>();
  const [showZoneForm, setShowZoneForm] = useState(false);
  const [editingRule, setEditingRule] = useState<DeliveryRuleRecord>();
  const [showRuleForm, setShowRuleForm] = useState(false);
  const [scope, setScope] = useState<DeliveryRulePayload["scope"]>("default");
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-delivery-settings"] }),
      queryClient.invalidateQueries({ queryKey: ["delivery-locations"] }),
      queryClient.invalidateQueries({ queryKey: ["checkout-quote"] }),
      queryClient.invalidateQueries({ queryKey: ["checkout-options"] }),
    ]);
  };

  const run = async (operation: () => Promise<unknown>, success: string) => {
    setBusy(true);
    try {
      await operation();
      await refresh();
      toast(success, "success");
    } catch (error) {
      toast(getErrorMessage(error), "error");
    } finally {
      setBusy(false);
    }
  };

  const saveZone = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const description = text(data, "description");
    const payload = {
      name: text(data, "name"),
      code: text(data, "code").toUpperCase(),
      ...(description ? { description } : {}),
      active: checked(data, "active"),
    };
    void run(
      () => (editingZone ? deliveryService.updateZone(editingZone.id, payload) : deliveryService.createZone(payload)),
      editingZone ? "Zone updated." : "Zone created.",
    );
    setEditingZone(undefined);
    setShowZoneForm(false);
  };

  const saveRule = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      const free = text(data, "freeAbove");
      const zone = text(data, "zone");
      const division = text(data, "division");
      const district = text(data, "district");
      const area = text(data, "area");
      const payload: DeliveryRulePayload = {
        name: text(data, "name"),
        scope,
        ...(zone ? { zone } : {}),
        ...(division ? { division } : {}),
        ...(district ? { district } : {}),
        ...(area ? { area } : {}),
        fee: minor(text(data, "fee")),
        ...(free ? { freeAbove: minor(free) } : {}),
        weightBrackets: parseBrackets(text(data, "weightBrackets")),
        etaMinDays: Number(text(data, "etaMinDays")),
        etaMaxDays: Number(text(data, "etaMaxDays")),
        active: checked(data, "active"),
      };
      void run(
        () => (editingRule ? deliveryService.updateRule(editingRule.id, payload) : deliveryService.createRule(payload)),
        editingRule ? "Rule updated." : "Rule created.",
      );
      setEditingRule(undefined);
      setShowRuleForm(false);
    } catch (error) {
      toast(getErrorMessage(error), "error");
    }
  };

  const remove = (kind: "zone" | "rule", id: string) => {
    if (!window.confirm(`Delete this delivery ${kind}?`)) return;
    const operation = kind === "zone" ? deliveryService.deleteZone(id) : deliveryService.deleteRule(id);
    void run(() => operation, `${kind[0]!.toUpperCase()}${kind.slice(1)} deleted.`);
  };

  if (settings.isPending) return <main className="page-container py-16"><LoadingState label="Loading delivery settings…" /></main>;
  if (settings.isError) return <main className="page-container py-16"><ErrorState message={getErrorMessage(settings.error)} onRetry={() => void settings.refetch()} /></main>;

  const { zones, rules } = settings.data;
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
    void run(
      () => (existing ? deliveryService.updateRule(existing.id, payload) : deliveryService.createRule(payload)),
      `${rate.label} rate saved.`,
    );
  };

  const toggleSection = (key: "zones" | "rules") => setOpenSection((current) => (current === key ? null : key));

  return (
    <main className="page-container py-6 sm:py-9">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Delivery charges</h1>
        <p className="mt-1 text-xs text-muted">Set your standard checkout rates or expand advanced rules below</p>
      </div>

      {/* Core Rates (Always Visible) */}
      <Card className="p-4 min-[380px]:p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-lg bg-accent/25 text-primary"><MapPinned className="size-4" /></span>
          <h2 className="text-base font-bold text-foreground">Standard checkout rates</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {rates.map(({ area, label, rule }) => (
            <form
              key={`${area}:${rule?.id}:${rule?.fee}`}
              onSubmit={(event) => saveCheckoutRate(event, area)}
              className="grid gap-3 rounded-2xl border border-line bg-background/60 p-4"
            >
              <Input
                required
                name="fee"
                label={`${label} (৳)`}
                type="number"
                inputMode="decimal"
                min="0"
                max="1000000"
                step="0.01"
                defaultValue={rule ? rule.fee / 100 : ""}
                placeholder="0"
              />
              <Button type="submit" size="sm" className="w-fit" disabled={busy}>
                <Save className="size-3.5" />Save {label.toLowerCase()}
              </Button>
            </form>
          ))}
        </div>
      </Card>

      {/* Accordion Sections */}
      <div className="mt-5 grid gap-3">
        {/* Accordion 1: Delivery Zones */}
        <Card className="overflow-hidden">
          <button
            type="button"
            onClick={() => toggleSection("zones")}
            aria-expanded={openSection === "zones"}
            className="flex w-full items-center justify-between gap-3 p-4 text-left transition hover:bg-background/60 sm:px-5"
          >
            <span className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/25 text-primary"><MapPin className="size-5" /></span>
              <span>
                <span className="flex items-center gap-2 font-bold text-foreground">
                  Delivery zones
                  <span className="rounded-full bg-background px-2 py-0.5 text-[11px] font-semibold text-muted">{zones.length}</span>
                </span>
                <span className="block text-xs text-muted">Group areas into custom shipping zones</span>
              </span>
            </span>
            <ChevronDown className={cn("size-4 shrink-0 text-muted transition-transform", openSection === "zones" && "rotate-180")} />
          </button>

          {openSection === "zones" ? (
            <div className="grid gap-4 border-t border-line bg-background/35 p-4 sm:p-5">
              <div className="flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditingZone(undefined);
                    setShowZoneForm((current) => !current);
                  }}
                >
                  <Plus className="size-4" />{showZoneForm && !editingZone ? "Close form" : "Add zone"}
                </Button>
              </div>

              {showZoneForm || editingZone ? (
                <form
                  key={editingZone?.id ?? "new-zone"}
                  onSubmit={saveZone}
                  className="grid gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4"
                >
                  <Input required name="name" label="Name" defaultValue={editingZone?.name} placeholder="Inside Dhaka" />
                  <Input required name="code" label="Code" defaultValue={editingZone?.code} placeholder="DHAKA-CITY" />
                  <Input name="description" label="Note (optional)" defaultValue={editingZone?.description} />
                  <div className="flex items-end gap-2">
                    <Checkbox name="active" label="Active" defaultChecked={editingZone?.active ?? true} />
                    <Button type="submit" size="sm" disabled={busy}>
                      <Save className="size-3.5" />{editingZone ? "Update" : "Save"}
                    </Button>
                  </div>
                </form>
              ) : null}

              <div className="grid gap-2">
                {zones.length === 0 ? (
                  <p className="py-3 text-center text-xs text-muted">No zones configured yet.</p>
                ) : zones.map((zone) => (
                  <div key={zone.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface p-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-foreground">
                        {zone.name} <span className="ml-1 text-xs font-normal text-muted">{zone.code}</span>
                      </p>
                      <span className={cn("text-xs font-semibold", zone.active ? "text-success" : "text-muted")}>
                        {zone.active ? "Active" : "Disabled"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="ghost" onClick={() => { setEditingZone(zone); setShowZoneForm(true); }}>
                        <Pencil className="size-3.5" />Edit
                      </Button>
                      <Button size="sm" variant="ghost" className="text-muted hover:text-error" onClick={() => remove("zone", zone.id)}>
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </Card>

        {/* Accordion 2: Advanced Pricing Rules */}
        <Card id="delivery-pricing-rules" className="overflow-hidden scroll-mt-24">
          <button
            type="button"
            onClick={() => toggleSection("rules")}
            aria-expanded={openSection === "rules"}
            className="flex w-full items-center justify-between gap-3 p-4 text-left transition hover:bg-background/60 sm:px-5"
          >
            <span className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/25 text-primary"><SlidersHorizontal className="size-5" /></span>
              <span>
                <span className="flex items-center gap-2 font-bold text-foreground">
                  Advanced pricing rules
                  <span className="rounded-full bg-background px-2 py-0.5 text-[11px] font-semibold text-muted">{rules.length}</span>
                </span>
                <span className="block text-xs text-muted">Location, free-shipping threshold &amp; weight rules</span>
              </span>
            </span>
            <ChevronDown className={cn("size-4 shrink-0 text-muted transition-transform", openSection === "rules" && "rotate-180")} />
          </button>

          {openSection === "rules" ? (
            <div className="grid gap-4 border-t border-line bg-background/35 p-4 sm:p-5">
              <div className="flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditingRule(undefined);
                    setScope("default");
                    setShowRuleForm((current) => !current);
                  }}
                >
                  <Plus className="size-4" />{showRuleForm && !editingRule ? "Close form" : "Add rule"}
                </Button>
              </div>

              {showRuleForm || editingRule ? (
                <form
                  key={editingRule?.id ?? "new-rule"}
                  onSubmit={saveRule}
                  className="grid gap-3.5 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4"
                >
                  <Input required name="name" label="Rule name" defaultValue={editingRule?.name} />
                  <Select name="scope" label="Scope" value={scope} onChange={(event) => setScope(event.target.value as DeliveryRulePayload["scope"])}>
                    {["default", "zone", "division", "district", "area"].map((value) => <option key={value} value={value}>{value}</option>)}
                  </Select>
                  {scope === "zone" ? (
                    <Select required name="zone" label="Zone" defaultValue={refId(editingRule?.zone)}>
                      <option value="">Choose zone</option>
                      {zones.map((zone) => <option key={zone.id} value={zone.id}>{zone.name}</option>)}
                    </Select>
                  ) : null}
                  {["division", "district", "area"].includes(scope) ? <Input required name="division" label="Division" defaultValue={editingRule?.division} /> : null}
                  {["district", "area"].includes(scope) ? <Input required name="district" label="District" defaultValue={editingRule?.district} /> : null}
                  {scope === "area" ? <Input required name="area" label="Area" defaultValue={editingRule?.area} /> : null}
                  <Input required name="fee" type="number" step="0.01" label="Base fee (৳)" defaultValue={(editingRule?.fee ?? 0) / 100} />
                  <Input name="freeAbove" type="number" step="0.01" label="Free above (৳)" placeholder="Optional" defaultValue={editingRule?.freeAbove === undefined ? "" : editingRule.freeAbove / 100} />
                  <Input required name="etaMinDays" type="number" label="Min days" defaultValue={editingRule?.etaMinDays ?? 1} />
                  <Input required name="etaMaxDays" type="number" label="Max days" defaultValue={editingRule?.etaMaxDays ?? 3} />
                  <Textarea
                    name="weightBrackets"
                    className="sm:col-span-2"
                    label="Weight ranges (optional)"
                    hint="One per line: 0-1000=0 or 1001-=80"
                    defaultValue={editingRule?.weightBrackets.map((item) => `${item.minWeightGrams}-${item.maxWeightGrams ?? ""}=${item.additionalFee / 100}`).join("\n")}
                  />
                  <div className="flex items-end gap-3 sm:col-span-2">
                    <Checkbox name="active" label="Active" defaultChecked={editingRule?.active ?? true} />
                    <Button type="submit" size="sm" disabled={busy}>
                      <Save className="size-3.5" />{editingRule ? "Update rule" : "Save rule"}
                    </Button>
                  </div>
                </form>
              ) : null}

              <div className="grid gap-2">
                {rules.length === 0 ? (
                  <p className="py-3 text-center text-xs text-muted">No pricing rules yet.</p>
                ) : rules.map((rule) => (
                  <div key={rule.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface p-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-bold text-foreground">{rule.name}</span>
                        <span className="rounded-full bg-background px-2 py-0.5 text-[11px] font-semibold capitalize text-muted">{rule.scope}</span>
                        <span className="text-xs font-bold text-primary">{formatMoney(rule.fee)}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        {rule.active ? "Active" : "Disabled"}
                        {rule.freeAbove !== undefined ? ` · Free above ${formatMoney(rule.freeAbove)}` : ""}
                        {` · ${rule.etaMinDays}–${rule.etaMaxDays} days`}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="ghost" onClick={() => { setEditingRule(rule); setScope(rule.scope); setShowRuleForm(true); }}>
                        <Pencil className="size-3.5" />Edit
                      </Button>
                      <Button size="sm" variant="ghost" className="text-muted hover:text-error" onClick={() => remove("rule", rule.id)}>
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </Card>
      </div>
    </main>
  );
}
