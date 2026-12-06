import { Eye, EyeOff, LockKeyhole, ShieldCheck } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router";

import { SecurityScanner, type ScannerState } from "@/components/auth/security-scanner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/form-controls";
import { useAuth } from "@/hooks/use-auth";
import { authService } from "@/services/auth-service";
import { getErrorMessage } from "@/utils/get-error-message";

type AuthMode = "login" | "register" | "forgot";

export function AuthPage({ admin = false, mode = "login" }: { admin?: boolean; mode?: AuthMode }) {
  const [scanner, setScanner] = useState<ScannerState>("idle");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const reducedMotion = useReducedMotion();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setScanner("scanning");
    const data = new FormData(event.currentTarget);
    try {
      if (mode === "forgot") {
        const response = await authService.forgotPassword(String(data.get("email") ?? ""));
        setScanner("success");
        setMessage(response.message);
      } else if (mode === "register") {
        await register({
          displayName: String(data.get("displayName") ?? ""), email: String(data.get("email") ?? ""),
          phone: String(data.get("phone") ?? "") || undefined, password: String(data.get("password") ?? ""),
        });
        setScanner("success");
        window.setTimeout(() => void navigate("/account"), reducedMotion ? 0 : 550);
      } else {
        await login(String(data.get("email") ?? ""), String(data.get("password") ?? ""), admin);
        setScanner("success");
        const destination = (location.state as { from?: string } | null)?.from ?? (admin ? "/admin" : "/account");
        window.setTimeout(() => void navigate(destination), reducedMotion ? 0 : 550);
      }
    } catch (error) {
      setScanner("error");
      setMessage(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  const title = admin ? "Admin command access" : mode === "register" ? "Create your account" : mode === "forgot" ? "Recover secure access" : "Welcome back";
  return (
    <section className="relative min-h-[calc(100vh-9rem)] overflow-hidden py-8 sm:py-14">
      <div className="warm-glow pointer-events-none absolute -left-40 top-0 size-[38rem] opacity-45" />
      <div className="page-container relative grid items-center gap-8 lg:grid-cols-[minmax(0,.88fr)_minmax(24rem,.72fr)]">
        <motion.div initial={reducedMotion ? false : { opacity: 0, x: -18 }} animate={{ opacity: 1, x: 0 }} className="hidden min-w-0 lg:block">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-surface/75 px-3 py-1.5 text-xs font-semibold uppercase tracking-[.16em] text-muted"><ShieldCheck className="size-4 text-primary" />Encrypted identity layer</p>
          <h1 className="type-hero max-w-2xl">{admin ? "Operate with clarity. Access with confidence." : "Your technology, protected by design."}</h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted">Short-lived access, secure session rotation, and a calm interface that keeps the security visible without getting in your way.</p>
          <SecurityScanner state={scanner} />
        </motion.div>

        <Card className="relative p-5 sm:p-8">
          <div className="mb-7 lg:hidden"><SecurityScanner state={scanner} /></div>
          <div className="mb-7">
            <span className="mb-3 grid size-11 place-items-center rounded-xl bg-primary/10 text-primary"><LockKeyhole className="size-5" /></span>
            <h2 className="type-heading">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted">{mode === "forgot" ? "Enter the email address for your account." : admin ? "Use your administrator email and password." : mode === "register" ? "Enter your details to create an account." : "Use your email address and password."}</p>
          </div>

          <form className="grid gap-4" onSubmit={submit} noValidate>
            {mode === "register" ? <Input label="Full name" name="displayName" autoComplete="name" minLength={2} maxLength={120} required /> : null}
            <Input label="Email address" name="email" type="email" autoComplete="email" required />
            {mode === "register" ? <Input label="Phone (optional)" name="phone" type="tel" autoComplete="tel" placeholder="+8801…" /> : null}
            {mode !== "forgot" ? <div className="relative">
              <Input label="Password" name="password" type={showPassword ? "text" : "password"} autoComplete={mode === "register" ? "new-password" : "current-password"} minLength={mode === "register" ? 10 : 1} required {...(mode === "register" ? { hint: "At least 10 characters with a letter and number." } : {})} />
              <button type="button" className="absolute right-2 top-7 grid size-10 place-items-center rounded-lg text-muted hover:bg-accent/20 hover:text-foreground" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
            </div> : null}
            {message ? <p role={scanner === "error" ? "alert" : "status"} className={scanner === "error" ? "text-sm text-error" : "text-sm text-success"}>{message}</p> : null}
            <Button type="submit" size="lg" disabled={busy} className="mt-1 w-full">{busy ? mode === "forgot" ? "Submitting…" : "Please wait…" : mode === "register" ? "Create secure account" : mode === "forgot" ? "Send recovery instructions" : admin ? "Enter admin console" : "Sign in securely"}</Button>
          </form>

          <div className="mt-6 flex flex-wrap justify-between gap-3 text-sm">
            {mode === "login" && !admin ? <Link className="text-muted hover:text-primary" to="/forgot-password">Forgot password?</Link> : <Link className="text-muted hover:text-primary" to="/login">{admin ? "Customer sign in" : "Back to sign in"}</Link>}
            {mode === "forgot" ? <Link className="font-semibold text-primary" to="/admin/login">Admin sign in</Link> : null}
            {mode === "login" && !admin ? <Link className="font-semibold text-primary" to="/register">Create account</Link> : null}
          </div>
        </Card>
      </div>
    </section>
  );
}
