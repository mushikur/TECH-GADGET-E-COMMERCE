import { adminRoles } from "@tech-commerce/shared";
import type { PropsWithChildren } from "react";
import { Navigate, useLocation } from "react-router";

import { LoadingState } from "@/components/states/loading-state";
import { useAuth } from "@/hooks/use-auth";

export function ProtectedRoute({ admin = false, children }: PropsWithChildren<{ admin?: boolean }>) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="page-container py-20"><LoadingState label="Restoring secure session…" /></div>;
  const allowed = user && (admin ? adminRoles.includes(user.role as (typeof adminRoles)[number]) : user.role === "customer");
  if (!allowed) return <Navigate to={admin ? "/admin/login" : "/login"} state={{ from: location.pathname }} replace />;
  return children;
}
