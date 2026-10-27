import type { AuthUser } from "@tech-commerce/shared";
import { useEffect, useMemo, useState, type PropsWithChildren } from "react";

import { authService } from "@/services/auth-service";
import { AuthContext, type AuthContextValue } from "@/contexts/auth-context-value";

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void authService.refresh().then((nextUser) => { if (active) setUser(nextUser); }).catch(() => undefined).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    async login(email, password, admin = false) {
      const nextUser = await authService.login({ email, password }, admin);
      setUser(nextUser);
      return nextUser;
    },
    async register(input) {
      const nextUser = await authService.register(input);
      setUser(nextUser);
      return nextUser;
    },
    async logout() {
      await authService.logout(user?.role !== "customer");
      setUser(null);
    },
    setUser,
  }), [loading, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
