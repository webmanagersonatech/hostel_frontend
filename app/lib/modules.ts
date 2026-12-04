/** Actions that can be granted on a module. */
export const PERMISSION_ACTIONS = ["view", "create", "edit", "delete", "download"] as const;
export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];

export type ModulePermission = { moduleName: string } & Record<PermissionAction, boolean>;

/** Same modules + sections as the sidebar. `key` is what is stored as moduleName. */
export const MODULE_GROUPS: { title: string; modules: { key: string; label: string }[] }[] = [
  { title: "Overview", modules: [{ key: "dashboard", label: "Dashboard" }] },
  {
    title: "Residents",
    modules: [
      { key: "students", label: "Students" },
      { key: "floor-map", label: "Floor Map" },
      { key: "blocks", label: "Blocks" },
      { key: "rooms", label: "Rooms" },
      { key: "allocation", label: "Allocation" },
    ],
  },
  {
    title: "Finance",
    modules: [
      { key: "fees", label: "Invoices" },
      { key: "payments", label: "Payments" },
      { key: "fee-plans", label: "Fee Plans" },
      { key: "reports", label: "Reports" },
    ],
  },
  {
    title: "Daily Operations",
    modules: [
      { key: "attendance", label: "Attendance" },
      { key: "leaves", label: "Leave Requests" },
      { key: "mess", label: "Mess Daily Counts" },
      { key: "mess-plans", label: "Mess Plans" },
      { key: "guests", label: "Guest Register" },
    ],
  },
  {
    title: "Administration",
    modules: [
      { key: "hostels", label: "Hostels" },
      { key: "users", label: "Users" },
    ],
  },
];

export const ALL_MODULES = MODULE_GROUPS.flatMap((g) => g.modules);

export const emptyPermission = (moduleName: string): ModulePermission => ({
  moduleName,
  view: false,
  create: false,
  edit: false,
  delete: false,
  download: false,
});

/** One row per module, merged with any saved permissions. */
export function buildPermissions(saved: Partial<ModulePermission>[] = []): ModulePermission[] {
  return ALL_MODULES.map((m) => ({
    ...emptyPermission(m.key),
    ...(saved.find((p) => p.moduleName === m.key) ?? {}),
  }));
}
