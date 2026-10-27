import { adminRoles, rolePermissions, type AdminPermission, type UserRole } from "@tech-commerce/shared";

export function isAdminRole(role: UserRole): role is Exclude<UserRole, "customer"> {
  return adminRoles.includes(role as Exclude<UserRole, "customer">);
}

export function resolvePermissions(role: UserRole, overrides: readonly string[] = []): readonly AdminPermission[] {
  if (!isAdminRole(role)) return [];
  const validOverrides = overrides.filter((permission): permission is AdminPermission =>
    Object.values(rolePermissions).some((permissions) => permissions.includes(permission as AdminPermission)));
  return [...new Set([...rolePermissions[role], ...validOverrides])];
}
