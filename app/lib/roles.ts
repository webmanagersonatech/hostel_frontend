export type Role = "superadmin" | "admin" | "user";

export const ROLE_LABEL: Record<Role, string> = {
  superadmin: "Super admin",
  admin: "Admin",
  user: "User",
};

/** Every page a hostel user works in day to day. */
const WORK: Role[] = ["superadmin", "admin", "user"];

/**
 * Which roles can open which route. Used by the sidebar + the route guard.
 *   superadmin: everything, and picks the hostel in the top bar
 *   admin:      everything in their own hostel except Hostels
 *   user:       the working pages only (no Hostels, Users or Staff)
 */
export const ROUTE_ACCESS: Record<string, Role[]> = {
  "/dashboard": WORK,
  "/students": WORK,
  "/blocks": WORK,
  "/rooms": WORK,
  "/floor-map": WORK,
  "/allocation": WORK,
  "/fees": WORK,
  "/payments": WORK,
  "/fee-plans": WORK,
  "/attendance": WORK,
  "/leaves": WORK,
  "/mess": WORK,
  "/mess-plans": WORK,
  "/guests": WORK,
  "/reports": WORK,
  "/staff": ["superadmin", "admin"],
  "/users": ["superadmin"],
  "/hostels": ["superadmin"],
  "/colleges": ["superadmin"],
  "/fee-approvals": ["superadmin"],
};

export function canAccess(role: Role | undefined, path: string): boolean {
  if (!role) return false;
  const key = Object.keys(ROUTE_ACCESS).find((k) => path === k || path.startsWith(k + "/"));
  return key ? ROUTE_ACCESS[key].includes(role) : true;
}

