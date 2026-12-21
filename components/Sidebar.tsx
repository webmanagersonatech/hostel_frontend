"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  X,
  LayoutDashboard,
  GraduationCap,
  BedDouble,
  Layers,
  Map,
  ArrowRightLeft,
  Wallet,
  FileText,
  CreditCard,
  Receipt,
  BarChart3,
  CalendarCheck,
  PlaneTakeoff,
  Utensils,
  ClipboardList,
  DoorOpen,
  Building2,
  Landmark,
  BadgeCheck,
  ShieldCheck,
  KeyRound,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  type LucideIcon,
} from "lucide-react";
import clsx from "clsx";

// ---- Types ----
type Permission = {
  moduleName: string;
  view?: boolean;
  create?: boolean;
  edit?: boolean;
  delete?: boolean;
  download?: boolean;
};

type SidebarUser = {
  role?: string;
  permissions?: Permission[];
} | null;

type MenuItem = {
  href?: string;
  label: string;
  icon: LucideIcon;
  submenu?: MenuItem[];
};

type NavGroupType = {
  title: string;
  items: MenuItem[];
};

// ---- Menu items ----
const allItems: MenuItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/students", label: "Students", icon: GraduationCap },
  {
    label: "Rooms & Beds",
    icon: BedDouble,
    submenu: [
      { href: "/floor-map", label: "Floor Map", icon: Map },
      { href: "/blocks", label: "Blocks", icon: Layers },
      { href: "/rooms", label: "Rooms", icon: BedDouble },
    ],
  },
  { href: "/allocation", label: "Allocation", icon: ArrowRightLeft },
  {
    label: "Fees",
    icon: Wallet,
    submenu: [
     
      { href: "/payments", label: "Payments", icon: CreditCard },
      { href: "/fee-plans", label: "Fee Plans", icon: Receipt },
      { href: "/fee-approvals", label: "Fee Approvals", icon: BadgeCheck },
    ],
  },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/attendance", label: "Attendance", icon: CalendarCheck },
  { href: "/leaves", label: "Leave Requests", icon: PlaneTakeoff },
  // {
  //   label: "Mess",
  //   icon: Utensils,
  //   submenu: [
  //     { href: "/mess", label: "Daily Counts", icon: ClipboardList },
  //     { href: "/mess-plans", label: "Mess Plans", icon: Utensils },
  //   ],
  // },
  { href: "/guests", label: "Guest Register", icon: DoorOpen },
  { href: "/hostels", label: "Hostels", icon: Building2 },
  { href: "/colleges", label: "Colleges", icon: Landmark },
  { href: "/users", label: "Users", icon: ShieldCheck },
];

// ---- Sections ----
const sectionOrder = ["Overview", "Residents", "Finance", "Daily Operations", "Administration"];

const labelToSectionMap: Record<string, string> = {
  Dashboard: "Overview",
  Students: "Residents",
  "Rooms & Beds": "Residents",
  Allocation: "Residents",
  Fees: "Finance",
  Reports: "Finance",
  Attendance: "Daily Operations",
  "Leave Requests": "Daily Operations",
  Mess: "Daily Operations",
  "Guest Register": "Daily Operations",
  Hostels: "Administration",
  Colleges: "Administration",
  Users: "Administration",
  Staff: "Administration",
};

// ---- Permission helpers ----
const isSuperAdmin = (user: SidebarUser) =>
  (user?.role ?? "").toLowerCase().replace(/[\s_-]/g, "") === "superadmin";

/** "/floor-map/12" -> "floor-map" (matches permissions[].moduleName) */
const moduleFromPath = (href: string) => href.split("/").filter(Boolean)[0] ?? "";

/** Superadmin sees all. Everyone else only modules with view === true. */
function canView(user: SidebarUser, href: string): boolean {
  if (!user) return false;
  if (isSuperAdmin(user)) return true;
  const mod = moduleFromPath(href);
  return !!user.permissions?.some((p) => p.moduleName === mod && p.view === true);
}

/** Keep only the menu items the user may view. A group shows only if a child is viewable. */
const filterItemsByPermission = (items: MenuItem[], user: SidebarUser): MenuItem[] =>
  items.reduce((acc: MenuItem[], item) => {
    if (item.href && canView(user, item.href)) {
      acc.push(item);
      return acc;
    }
    if (item.submenu) {
      const sub = item.submenu.filter((s) => s.href && canView(user, s.href));
      if (sub.length > 0) acc.push({ ...item, submenu: sub });
    }
    return acc;
  }, []);

// ---- Other helpers ----
function isActivePath(href: string | undefined, pathname: string) {
  if (!href) return false;
  return pathname === href || pathname.startsWith(href + "/");
}

const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40";

function groupItems(items: MenuItem[]): NavGroupType[] {
  const groups: Record<string, MenuItem[]> = {};
  for (const item of items) {
    const section = labelToSectionMap[item.label] || "Others";
    if (!groups[section]) groups[section] = [];
    groups[section].push(item);
  }
  return sectionOrder
    .filter((title) => groups[title]?.length)
    .map((title) => ({ title, items: groups[title] }));
}

// ---- NavLink ----
function NavLink({
  item,
  pathname,
  collapsed,
  onClose,
  nested = false,
}: {
  item: MenuItem;
  pathname: string;
  collapsed: boolean;
  onClose: () => void;
  nested?: boolean;
}) {
  const active = isActivePath(item.href, pathname);

  return (
    <Link
      href={item.href as any}
      onClick={onClose}
      title={collapsed ? item.label : undefined}
      aria-current={active ? "page" : undefined}
      className={clsx(
        "group relative flex items-center gap-3 rounded-xl text-[14px] transition-colors",
        focusRing,
        collapsed ? "mx-auto h-10 w-10 justify-center" : nested ? "h-9 px-3" : "h-11 px-3",
        active
          ? "bg-blue-50 font-semibold text-blue-700"
          : "font-medium text-slate-600 hover:bg-slate-100/70 hover:text-slate-900"
      )}
    >
      {!nested && (
        <item.icon
          strokeWidth={1.75}
          className={clsx(
            "h-[18px] w-[18px] shrink-0 transition-colors",
            active ? "text-blue-600" : "text-slate-400 group-hover:text-slate-600"
          )}
        />
      )}
      {!collapsed && <span className="truncate">{item.label}</span>}
      {active && !collapsed && !nested && (
        <span className="absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r bg-emerald-500" />
      )}
    </Link>
  );
}

// ---- NavGroup ----
function NavGroup({
  item,
  pathname,
  collapsed,
  onClose,
  onExpand,
}: {
  item: MenuItem;
  pathname: string;
  collapsed: boolean;
  onClose: () => void;
  onExpand: () => void;
}) {
  const childActive = !!item.submenu?.some((s) => isActivePath(s.href, pathname));
  const [open, setOpen] = useState(childActive);

  useEffect(() => {
    if (childActive) setOpen(true);
  }, [childActive]);

  return (
    <div>
      <button
        type="button"
        onClick={() => (collapsed ? onExpand() : setOpen((o) => !o))}
        title={collapsed ? item.label : undefined}
        aria-expanded={open}
        className={clsx(
          "group flex items-center gap-3 rounded-xl text-[14px] transition-colors",
          focusRing,
          collapsed ? "mx-auto h-10 w-10 justify-center" : "h-11 w-full px-3",
          childActive
            ? "bg-blue-50/80 font-semibold text-blue-700 ring-1 ring-blue-100"
            : "font-medium text-slate-600 hover:bg-slate-100/70 hover:text-slate-900"
        )}
      >
        <item.icon
          strokeWidth={1.75}
          className={clsx(
            "h-[18px] w-[18px] shrink-0 transition-colors",
            childActive ? "text-blue-600" : "text-slate-400 group-hover:text-slate-600"
          )}
        />
        {!collapsed && (
          <>
            <span className="flex-1 truncate text-left">{item.label}</span>
            <ChevronDown
              strokeWidth={2}
              className={clsx("h-4 w-4 text-slate-400 transition-transform duration-200", open && "rotate-180")}
            />
          </>
        )}
      </button>

      {!collapsed && (
        <div
          className={clsx(
            "grid transition-[grid-template-rows] duration-200 ease-out",
            open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
          )}
        >
          <div className="overflow-hidden">
            <div className="ml-[27px] mt-0.5 space-y-0.5 border-l border-slate-200 pl-3">
              {item.submenu?.map((s) => (
                <NavLink
                  key={s.href || s.label}
                  item={s}
                  pathname={pathname}
                  collapsed={false}
                  onClose={onClose}
                  nested
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---- Sidebar ----
export default function Sidebar({
  open,
  user,
  onClose,
  collapsed,
  onToggleCollapse,
}: {
  open: boolean;
  user?: SidebarUser;
  onClose: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}) {
  const pathname = usePathname();

  const groups = groupItems(filterItemsByPermission(allItems, user ?? null));
  const rail = collapsed;

  return (
    <aside
      className={clsx(
        "fixed inset-y-0 left-0 z-40 flex flex-col overflow-hidden border-r border-slate-200 bg-white",
        "text-slate-900 shadow-sm",
        "transition-[transform,width] duration-300 ease-out",
        "w-72",
        rail ? "lg:w-[68px]" : "lg:w-72",
        open ? "translate-x-0" : "-translate-x-full",
        "lg:translate-x-0"
      )}
    >
      {/* Brand */}
      <div
        className={clsx(
          "relative z-10 flex h-16 shrink-0 items-center border-b border-slate-200 bg-white/80",
          rail ? "justify-center px-2" : "justify-between px-4"
        )}
      >
        {!rail && (
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white ring-1 ring-blue-200">
              <KeyRound className="h-5 w-5" strokeWidth={2.25} />
            </span>
            <div className="flex flex-col leading-none">
              <span className="text-[16px] font-semibold tracking-wide text-slate-900">
                HOSTEL <span className="text-blue-600">MANAGEMENT</span>
              </span>
              <span className="mt-1.5 text-[9.5px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                Rooms • Beds • People
              </span>
            </div>
          </div>
        )}
        {rail && (
          <span className="hidden h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white lg:flex">
            <KeyRound className="h-4 w-4" strokeWidth={2.25} />
          </span>
        )}
        <button
          type="button"
          onClick={onClose}
          className={clsx(
            "grid h-8 w-8 place-items-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 lg:hidden",
            focusRing
          )}
          aria-label="Close menu"
        >
          <X className="h-4 w-4" strokeWidth={2} />
        </button>
      </div>

      {/* Nav */}
      <nav className="relative z-10 flex-1 space-y-4 overflow-y-auto px-2 pb-3 pt-3" aria-label="Main">
        {groups.length === 0 && (
          <p className="px-3 py-2 text-[14px] text-slate-400">No menu available for your permissions.</p>
        )}
        {groups.map((g) => (
          <div key={g.title}>
            {!rail ? (
              <p className="mb-1.5 px-3 text-[12px] font-semibold uppercase tracking-wider text-slate-400">
                {g.title}
              </p>
            ) : (
              <div className="mx-auto mb-2 h-px w-6 bg-slate-200" />
            )}
            <div className="space-y-0.5">
              {g.items.map((item) =>
                item.submenu ? (
                  <NavGroup
                    key={item.label}
                    item={item}
                    pathname={pathname}
                    collapsed={rail}
                    onClose={onClose}
                    onExpand={onToggleCollapse}
                  />
                ) : (
                  <NavLink
                    key={item.href || item.label}
                    item={item}
                    pathname={pathname}
                    collapsed={rail}
                    onClose={onClose}
                  />
                )
              )}
            </div>
          </div>
        ))}
      </nav>

      {/* Collapse toggle (desktop only) */}
      <div className="relative z-10 hidden shrink-0 border-t border-slate-200 p-2 lg:block">
        <button
          type="button"
          onClick={onToggleCollapse}
          title={rail ? "Expand sidebar" : "Collapse sidebar"}
          className={clsx(
            "flex h-10 items-center gap-3 rounded-lg px-3 text-[14px] font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900",
            rail ? "mx-auto w-10 justify-center px-0" : "w-full",
            focusRing
          )}
        >
          {rail ? (
            <PanelLeftOpen className="h-[18px] w-[18px]" strokeWidth={1.75} />
          ) : (
            <>
              <PanelLeftClose className="h-[18px] w-[18px]" strokeWidth={1.75} />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}