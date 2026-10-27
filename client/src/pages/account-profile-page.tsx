import { useState, type FormEvent } from "react";

import { AccountPageHeading } from "@/components/account/account-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/form-controls";
import { useAuth } from "@/hooks/use-auth";
import { authService } from "@/services/auth-service";
import { getErrorMessage } from "@/utils/get-error-message";

export function AccountProfilePage() {
  const { user, setUser } = useAuth();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    const data = new FormData(event.currentTarget);
    const phone = String(data.get("phone") ?? "").trim();
    try { setUser(await authService.updateProfile({ displayName: String(data.get("displayName") ?? ""), ...(phone ? { phone } : {}) })); setMessage("Profile updated."); }
    catch (error) { setMessage(getErrorMessage(error)); }
    finally { setBusy(false); }
  }
  return <div><AccountPageHeading eyebrow="Personal details" title="Profile" description="Keep your delivery contact details accurate. Changing a phone number resets its verification status." />
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]"><Card className="p-5 sm:p-7"><form className="grid gap-4" onSubmit={submit}><Input label="Display name" name="displayName" defaultValue={user?.displayName} required /><Input label="Email" value={user?.email ?? ""} disabled hint="Email changes are handled by support for account safety." /><Input label="Phone" name="phone" type="tel" defaultValue={user?.phone ?? ""} placeholder="+8801…" /><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save profile"}</Button>{message ? <p role="status" className="text-sm text-muted">{message}</p> : null}</form></Card>
      <Card className="p-5"><h3 className="font-semibold">Verification</h3><div className="mt-4 grid gap-3 text-sm"><div className="flex items-center justify-between gap-3"><span>Email</span><Badge tone={user?.emailVerified ? "success" : "warning"}>{user?.emailVerified ? "Verified" : "Pending"}</Badge></div><div className="flex items-center justify-between gap-3"><span>Phone</span><Badge tone={user?.phoneVerified ? "success" : "warning"}>{user?.phoneVerified ? "Verified" : "Pending"}</Badge></div></div><p className="mt-4 text-xs leading-5 text-muted">Verification delivery is configured by the platform. Requests never expose whether another account exists.</p></Card>
    </div>
  </div>;
}
