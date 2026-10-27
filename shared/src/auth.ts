export const adminRoles = ["super-admin", "admin", "product-manager", "order-manager", "support-manager"] as const;
export const userRoles = ["customer", ...adminRoles] as const;

export type UserRole = (typeof userRoles)[number];
export type AdminRole = (typeof adminRoles)[number];

export const adminPermissions = [
  "admin:access",
  "users:read",
  "users:manage",
  "products:read",
  "products:manage",
  "orders:read",
  "orders:manage",
  "support:manage",
  "settings:manage",
] as const;

export type AdminPermission = (typeof adminPermissions)[number];

export const rolePermissions: Record<AdminRole, readonly AdminPermission[]> = {
  "super-admin": adminPermissions,
  admin: ["admin:access", "users:read", "products:read", "products:manage", "orders:read", "orders:manage", "support:manage"],
  "product-manager": ["admin:access", "products:read", "products:manage"],
  "order-manager": ["admin:access", "orders:read", "orders:manage"],
  "support-manager": ["admin:access", "users:read", "orders:read", "support:manage"],
};

export interface AuthenticatedUser {
  id: string;
  role: UserRole;
  sessionId: string;
  permissions: readonly AdminPermission[];
}

export interface AuthUser {
  id: string;
  displayName: string;
  email?: string;
  phone?: string;
  role: UserRole;
  emailVerified: boolean;
  phoneVerified: boolean;
}

export interface AuthResult {
  accessToken: string;
  expiresInSeconds: number;
  user: AuthUser;
}

