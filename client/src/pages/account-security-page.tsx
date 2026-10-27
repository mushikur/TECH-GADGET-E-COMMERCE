import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Laptop, LockKeyhole, LogOut, ShieldCheck, Smartphone } from "lucide-react";
import { useState, type FormEvent } from "react";

import { AccountPageHeading } from "@/components/account/account-ui";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/form-controls";
import { ConfirmationDialog } from "@/components/ui/overlays";
import { useAuth } from "@/hooks/use-auth";
import { accountService } from "@/services/account-service";
import { authService } from "@/services/auth-service";
import { getErrorMessage } from "@/utils/get-error-message";

export function AccountSecurityPage() {
  const { setUser } = useAuth();
  const client = useQueryClient();
  const [message, setMessage] = useState("");
  const sessions = useQuery({ queryKey: ["account-sessions"], queryFn: accountService.sessions });
  const revoke = useMutation({ mutationFn: accountService.revokeSession, onSuccess: async () => { await client.invalidateQueries({ queryKey: ["account-sessions"] }); } });
  const revokeOthers = useMutation({ mutationFn: accountService.revokeOtherSessions, onSuccess: async (result) => { setMessage(`${result.revoked} other session${result.revoked === 1 ? "" : "s"} revoked.`); await client.invalidateQueries({ queryKey: ["account-sessions"] }); } });
  async function changePassword(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setMessage(""); const data = new FormData(event.currentTarget); try { await authService.changePassword(String(data.get("currentPassword")), String(data.get("newPassword"))); setUser(null); window.location.assign("/login"); } catch (error) { setMessage(getErrorMessage(error)); } }
  return <div><AccountPageHeading eyebrow="Account protection" title="Security" description="Review signed-in devices, end sessions you do not recognize, and keep your password current." />
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]"><Card className="p-5 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><ShieldCheck className="size-5 text-primary" /><h3 className="font-semibold">Active sessions</h3></div><ConfirmationDialog trigger={<Button variant="outline" size="sm"><LogOut className="size-4" />Sign out other devices</Button>} title="Sign out other devices?" description="Your current session stays active. All other refresh sessions for this account will be revoked." confirmLabel="Revoke other sessions" onConfirm={() => revokeOthers.mutate()} /></div>{sessions.isPending ? <div className="mt-5"><LoadingState label="Loading sessions…" /></div> : sessions.isError ? <div className="mt-5"><ErrorState message={getErrorMessage(sessions.error)} onRetry={() => void sessions.refetch()} /></div> : <div className="mt-5 grid gap-3">{sessions.data.map((session) => { const mobile = /mobile|android|iphone/i.test(session.userAgent); const Icon = mobile ? Smartphone : Laptop; return <div key={session.id} className="flex flex-col gap-3 rounded-card border border-line p-4 sm:flex-row sm:items-center"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/35 text-primary"><Icon className="size-5" /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="truncate text-sm font-semibold">{session.userAgent}</p>{session.current ? <Badge tone="success">Current</Badge> : null}</div><p className="mt-1 text-xs text-muted">Last active {new Date(session.lastUsedAt).toLocaleString("en-BD", { dateStyle: "medium", timeStyle: "short" })}</p></div>{!session.current ? <Button variant="ghost" size="sm" onClick={() => revoke.mutate(session.id)} disabled={revoke.isPending}>Revoke</Button> : null}</div>; })}</div>}</Card>
      <Card className="h-fit p-5 sm:p-6"><LockKeyhole className="size-5 text-primary" /><h3 className="mt-3 font-semibold">Change password</h3><p className="mt-2 text-xs leading-5 text-muted">Changing your password securely signs out every device, including this one.</p><form className="mt-5 grid gap-4" onSubmit={changePassword}><Input label="Current password" name="currentPassword" type="password" autoComplete="current-password" required /><Input label="New password" name="newPassword" type="password" autoComplete="new-password" minLength={10} required hint="At least 10 characters with a letter and number." /><Button type="submit">Update password</Button></form>{message ? <p className="mt-4 text-sm text-muted" role="status">{message}</p> : null}</Card>
    </div>
  </div>;
}
