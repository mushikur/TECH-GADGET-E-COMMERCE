import type { AuthUser } from "@tech-commerce/shared";
import { createContext } from "react";

export interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string, admin?: boolean) => Promise<AuthUser>;
  register: (input: { displayName: string; email: string; phone?: string | undefined; password: string }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  setUser: (user: AuthUser | null) => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
