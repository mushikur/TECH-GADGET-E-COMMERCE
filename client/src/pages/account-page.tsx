import { CreditCard, FolderTree, PackageSearch, RefreshCcw, Route, Truck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/form-controls";
import { useAuth } from "@/hooks/use-auth";
import { authService } from "@/services/auth-service";
import { getErrorMessage } from "@/utils/get-error-message";

export function AccountPage({ admin = false }: { admin?: boolean }) {
  const { user, setUser, logout } = useAuth();
  const [message, setMessage] = useState("");
  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage("");
    const data = new FormData(event.currentTarget);
    const phone = String(data.get("phone") ?? "");
    try { const next = await authService.updateProfile({ displayName: String(data.get("displayName") ?? ""), ...(phone ? { phone } : {}) }); setUser(next); setMessage("Profile updated."); }
    catch (error) { setMessage(getErrorMessage(error)); }
  }
  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage("");
    const data = new FormData(event.currentTarget);
    try { await authService.changePassword(String(data.get("currentPassword") ?? ""), String(data.get("newPassword") ?? "")); setUser(null); window.location.assign(admin ? "/admin/login" : "/login"); }
    catch (error) { setMessage(getErrorMessage(error)); }
  }
  return <section className="page-container py-10 sm:py-16"><div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.18em] text-primary">{admin ? "Admin console" : "Secure account"}</p><h1 className="type-heading mt-2">Hello, {user?.displayName}</h1><p className="mt-2 text-sm text-muted">Role: {user?.role}</p></div><div className="flex flex-wrap gap-2">{admin && ["super-admin", "admin", "product-manager"].includes(user?.role ?? "") ? <><Button asChild><Link to="/admin/products"><PackageSearch className="size-4" />Manage products</Link></Button><Button asChild variant="outline"><Link to="/admin/taxonomy"><FolderTree className="size-4" />Catalog structure</Link></Button></> : null}{admin && ["super-admin", "admin", "order-manager"].includes(user?.role ?? "") ? <Button asChild variant="outline"><Link to="/admin/returns"><RefreshCcw className="size-4" />Return requests</Link></Button> : null}{admin && user?.role === "super-admin" ? <><Button asChild variant="outline"><Link to="/admin/settings/checkout"><CreditCard className="size-4" />Checkout settings</Link></Button><Button asChild variant="outline"><Link to="/admin/settings/delivery"><Truck className="size-4" />Delivery settings</Link></Button><Button asChild variant="outline"><Link to="/admin/settings/couriers"><Route className="size-4" />Courier settings</Link></Button></> : null}<Button variant="outline" onClick={() => void logout()}>Sign out</Button></div></div>{message ? <p role="status" className="mb-5 text-sm text-muted">{message}</p> : null}<div className="grid gap-5 lg:grid-cols-2"><Card className="p-5 sm:p-7"><h2 className="type-product">Profile</h2><form className="mt-5 grid gap-4" onSubmit={saveProfile}><Input label="Display name" name="displayName" defaultValue={user?.displayName} required /><Input label="Phone" name="phone" type="tel" defaultValue={user?.phone ?? ""} placeholder="+8801…" /><Button type="submit">Save profile</Button></form></Card><Card className="p-5 sm:p-7"><h2 className="type-product">Change password</h2><form className="mt-5 grid gap-4" onSubmit={savePassword}><Input label="Current password" name="currentPassword" type="password" autoComplete="current-password" required /><Input label="New password" name="newPassword" type="password" autoComplete="new-password" minLength={10} required /><Button type="submit" variant="secondary">Change password</Button></form></Card></div></section>;
}
