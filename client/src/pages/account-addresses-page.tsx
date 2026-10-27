import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";

import { AccountPageHeading } from "@/components/account/account-ui";
import { LocationSearch } from "@/components/checkout/location-search";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, Input } from "@/components/ui/form-controls";
import { ConfirmationDialog, Modal } from "@/components/ui/overlays";
import { accountService, type SavedAddress } from "@/services/account-service";
import type { DeliveryLocationRecord } from "@/services/delivery-service";
import { getErrorMessage } from "@/utils/get-error-message";

function AddressForm({ address, onDone }: { address?: SavedAddress; onDone: () => void }) {
  const client = useQueryClient();
  const [location, setLocation] = useState<DeliveryLocationRecord | undefined>(address ? { id: address.locationId, code: address.locationCode, label: address.locationLabel, division: address.division, district: address.district, area: address.area, active: true } : undefined);
  const [error, setError] = useState("");
  const mutation = useMutation({ mutationFn: (payload: Parameters<typeof accountService.createAddress>[0]) => address ? accountService.updateAddress(address.id, payload) : accountService.createAddress(payload), onSuccess: async () => { await Promise.all([client.invalidateQueries({ queryKey: ["account-addresses"] }), client.invalidateQueries({ queryKey: ["account-dashboard"] })]); onDone(); }, onError: (caught) => setError(getErrorMessage(caught)) });
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (!location) { setError("Choose a delivery location."); return; } const data = new FormData(event.currentTarget); const optional = (name: string) => String(data.get(name) ?? "").trim(); mutation.mutate({ label: optional("label"), recipientName: optional("recipientName"), phone: optional("phone"), locationId: location.id, line1: optional("line1"), ...(optional("line2") ? { line2: optional("line2") } : {}), ...(optional("postalCode") ? { postalCode: optional("postalCode") } : {}), isDefault: data.get("isDefault") === "on" }); }
  return <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}><Input label="Label" name="label" defaultValue={address?.label} placeholder="Home" required /><Input label="Recipient name" name="recipientName" defaultValue={address?.recipientName} required /><Input label="Phone" name="phone" type="tel" defaultValue={address?.phone} placeholder="+8801…" required /><LocationSearch value={location} onChange={setLocation} error={!location && error ? "Choose a location." : undefined} /><Input label="Address" name="line1" defaultValue={address?.line1} placeholder="House, road, landmark" required /><Input label="Apartment / floor" name="line2" defaultValue={address?.line2} /><Input label="Postal code" name="postalCode" defaultValue={address?.postalCode} /><div className="flex items-end"><Checkbox label="Make this my default address" name="isDefault" defaultChecked={address?.isDefault} /></div>{error ? <p className="text-sm text-error sm:col-span-2" role="alert">{error}</p> : null}<Button type="submit" className="sm:col-span-2" disabled={mutation.isPending}>{mutation.isPending ? "Saving…" : address ? "Update address" : "Save address"}</Button></form>;
}

export function AccountAddressesPage() {
  const client = useQueryClient();
  const [editing, setEditing] = useState<SavedAddress | undefined>();
  const [open, setOpen] = useState(false);
  const query = useQuery({ queryKey: ["account-addresses"], queryFn: accountService.addresses });
  const remove = useMutation({ mutationFn: accountService.deleteAddress, onSuccess: async () => { await Promise.all([client.invalidateQueries({ queryKey: ["account-addresses"] }), client.invalidateQueries({ queryKey: ["account-dashboard"] })]); } });
  return <div><AccountPageHeading eyebrow="Faster checkout" title="Saved addresses" description="Save trusted Bangladesh delivery locations without exposing courier configuration fields." action={<Button onClick={() => { setEditing(undefined); setOpen(true); }}><Plus className="size-4" />Add address</Button>} />
    {query.isPending ? <LoadingState label="Loading addresses…" /> : query.isError ? <ErrorState message={getErrorMessage(query.error)} onRetry={() => void query.refetch()} /> : query.data.length ? <div className="grid gap-4 md:grid-cols-2">{query.data.map((address) => <Card key={address.id} className="p-5"><div className="flex items-start justify-between gap-3"><span className="grid size-10 place-items-center rounded-xl bg-accent/40 text-primary"><MapPin className="size-5" /></span>{address.isDefault ? <Badge tone="success">Default</Badge> : null}</div><h3 className="mt-4 font-semibold">{address.label}</h3><p className="mt-2 text-sm leading-6 text-muted">{address.recipientName}<br />{address.line1}{address.line2 ? `, ${address.line2}` : ""}<br />{address.locationLabel}<br />{address.phone}</p><div className="mt-4 flex gap-2 border-t border-line pt-4"><Button variant="ghost" size="sm" onClick={() => { setEditing(address); setOpen(true); }}><Pencil className="size-4" />Edit</Button><ConfirmationDialog trigger={<Button variant="ghost" size="sm"><Trash2 className="size-4" />Delete</Button>} title="Delete saved address?" description="This removes it from your account. Historical orders keep their original delivery snapshot." confirmLabel="Delete address" onConfirm={() => remove.mutate(address.id)} /></div></Card>)}</div> : <EmptyState title="No saved addresses" description="Add home or work details for a quicker one-page checkout." action={<Button onClick={() => setOpen(true)}>Add your first address</Button>} />}
    <Modal open={open} onOpenChange={setOpen} title={editing ? "Edit address" : "Add address"} description="Customer-friendly delivery details only."><AddressForm {...(editing ? { address: editing } : {})} onDone={() => setOpen(false)} /></Modal>
  </div>;
}
