import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/form-controls";
import { authService } from "@/services/auth-service";
import { getErrorMessage } from "@/utils/get-error-message";

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const token = params.get("token") ?? "";
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage("");
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    try { await authService.resetPassword(token, password); setMessage("Password reset. Redirecting to sign in…"); window.setTimeout(() => void navigate("/login"), 700); }
    catch (error) { setMessage(getErrorMessage(error)); }
    finally { setBusy(false); }
  }
  return <section className="page-container grid min-h-[70vh] place-items-center py-12"><Card className="w-full max-w-lg p-6 sm:p-8"><h1 className="type-heading">Set a new password</h1><p className="mt-2 text-sm text-muted">Use at least 10 characters with a letter and number.</p>{token ? <form className="mt-6 grid gap-4" onSubmit={submit}><Input label="New password" name="password" type="password" autoComplete="new-password" minLength={10} required />{message ? <p role="status" className="text-sm text-muted">{message}</p> : null}<Button type="submit" disabled={busy}>{busy ? "Updating…" : "Update password"}</Button></form> : <div className="mt-6"><p className="text-sm text-error">This reset link is incomplete.</p><Button asChild variant="outline" className="mt-4"><Link to="/forgot-password">Request a new link</Link></Button></div>}</Card></section>;
}
