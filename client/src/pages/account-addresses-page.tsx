import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";

import { AccountPageHeading } from "@/components/account/account-ui";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, Input, Textarea } from "@/components/ui/form-controls";
import { ConfirmationDialog, Modal } from "@/components/ui/overlays";
import { useAuth } from "@/hooks/use-auth";
import { accountService, type SavedAddress } from "@/services/account-service";
import { getErrorMessage } from "@/utils/get-error-message";

function AddressForm({ address, onDone }: { address?: SavedAddress; onDone: () => void }) {
  const client = useQueryClient();
  const { user } = useAuth();
  const [error, setError] = useState("");
  const mutation = useMutation({
    mutationFn: (payload: Parameters<typeof accountService.createAddress>[0]) =>
      address ? accountService.updateAddress(address.id, payload) : accountService.createAddress(payload),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["account-addresses"] }),
        client.invalidateQueries({ queryKey: ["account-dashboard"] }),
      ]);
      onDone();
    },
    onError: (caught) => setError(getErrorMessage(caught)),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name) ?? "").trim();
    mutation.mutate({
      label: field("label") || "Home",
      recipientName: field("recipientName"),
      phone: field("phone"),
      line1: field("line1"),
      isDefault: data.get("isDefault") === "on",
    });
  }

  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
      <Input label="Label" name="label" defaultValue={address?.label ?? "Home"} placeholder="Home or Office" required />
      <Input label="Recipient name" name="recipientName" defaultValue={address?.recipientName ?? user?.displayName ?? ""} placeholder="Full name" required />
      <Input className="sm:col-span-2" label="Phone" name="phone" type="tel" defaultValue={address?.phone ?? user?.phone ?? ""} placeholder="01712345678" required />
      <div className="sm:col-span-2">
        <Textarea
          label="Full address"
          name="line1"
          rows={3}
          minLength={5}
          maxLength={200}
          defaultValue={address?.line1 ?? ""}
          placeholder="House or village, road, thana and district"
          required
        />
      </div>
      <div className="sm:col-span-2">
        <Checkbox label="Make this my default address" name="isDefault" defaultChecked={address?.isDefault ?? true} />
      </div>
      {error ? <p className="text-sm text-error sm:col-span-2" role="alert">{error}</p> : null}
      <Button type="submit" className="sm:col-span-2" disabled={mutation.isPending}>
        {mutation.isPending ? "Saving…" : address ? "Update address" : "Save address"}
      </Button>
    </form>
  );
}

export function AccountAddressesPage() {
  const client = useQueryClient();
  const [editing, setEditing] = useState<SavedAddress | undefined>();
  const [open, setOpen] = useState(false);
  const query = useQuery({ queryKey: ["account-addresses"], queryFn: accountService.addresses });
  const remove = useMutation({
    mutationFn: accountService.deleteAddress,
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["account-addresses"] }),
        client.invalidateQueries({ queryKey: ["account-dashboard"] }),
      ]);
    },
  });

  return (
    <div>
      <AccountPageHeading
        eyebrow="Faster checkout"
        title="Saved addresses"
        description="Save your delivery address once so checkout fills in automatically."
        action={<Button onClick={() => { setEditing(undefined); setOpen(true); }}><Plus className="size-4" />Add address</Button>}
      />
      {query.isPending ? (
        <LoadingState label="Loading addresses…" />
      ) : query.isError ? (
        <ErrorState message={getErrorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : query.data.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {query.data.map((address) => (
            <Card key={address.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-accent/40 text-primary"><MapPin className="size-5" /></span>
                {address.isDefault ? <Badge tone="success">Default</Badge> : null}
              </div>
              <h3 className="mt-4 font-semibold">{address.label}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">
                {address.recipientName}<br />
                {address.line1}{address.line2 ? `, ${address.line2}` : ""}
                {address.locationLabel ? <><br />{address.locationLabel}</> : null}
                <br />{address.phone}
              </p>
              <div className="mt-4 flex gap-2 border-t border-line pt-4">
                <Button variant="ghost" size="sm" onClick={() => { setEditing(address); setOpen(true); }}><Pencil className="size-4" />Edit</Button>
                <ConfirmationDialog
                  trigger={<Button variant="ghost" size="sm"><Trash2 className="size-4" />Delete</Button>}
                  title="Delete saved address?"
                  description="This removes it from your account. Historical orders keep their original delivery snapshot."
                  confirmLabel="Delete address"
                  onConfirm={() => remove.mutate(address.id)}
                />
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No saved addresses"
          description="Add your address once for faster checkout."
          action={<Button onClick={() => setOpen(true)}>Add your first address</Button>}
        />
      )}
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={editing ? "Edit address" : "Add address"}
        description="Your saved phone number and address will auto-fill at checkout."
      >
        <AddressForm {...(editing ? { address: editing } : {})} onDone={() => setOpen(false)} />
      </Modal>
    </div>
  );
}
