import type { RouteRule } from "@/features/auth/access";
import type { PermissionKey } from "@/lib/permissions/keys";

export interface AdminNavItem {
  label: string;
  href: string;
  icon: string;
  permission: PermissionKey;
  built: boolean;
}

export interface AdminNavGroup {
  label: string;
  items: AdminNavItem[];
}

// Figma 241:10955. The operational reports permission remains valid at reception.
export const adminNav: AdminNavGroup[] = [
  {
    label: "Front desk",
    items: [
      { label: "Overview", href: "/admin", icon: "AdminIconOverview", permission: "dashboard.operational", built: true },
      { label: "QR Scanner", href: "/admin/scanner", icon: "Icon", permission: "attendance.scan", built: true },
      { label: "Attendance", href: "/admin/attendance", icon: "Icon1", permission: "attendance.view", built: true },
    ],
  },
  {
    label: "People",
    items: [
      { label: "Members", href: "/admin/members", icon: "Icon2", permission: "members.view", built: true },
      { label: "Leads", href: "/admin/leads", icon: "Icon3", permission: "leads.view", built: true },
      { label: "Staff", href: "/admin/staff", icon: "Icon4", permission: "staff.manage", built: true },
      { label: "Trainers", href: "/admin/trainers", icon: "Icon5", permission: "staff.manage", built: true },
    ],
  },
  {
    label: "Business",
    items: [
      { label: "Memberships", href: "/admin/memberships", icon: "Icon6", permission: "memberships.view", built: true },
      { label: "PT packages", href: "/admin/pt-packages", icon: "Icon7", permission: "plans.manage", built: true },
      { label: "Payments", href: "/admin/payments", icon: "Icon8", permission: "payments.create", built: true },
      { label: "Expenses", href: "/admin/expenses", icon: "Icon9", permission: "expenses.manage", built: true },
      { label: "Reports & Analytics", href: "/admin/reports", icon: "Icon10", permission: "reports.operational", built: true },
    ],
  },
  {
    label: "Content",
    items: [
      { label: "Exercise Library", href: "/admin/exercises", icon: "Icon11", permission: "exercises.manage", built: true },
      { label: "Workout Plans", href: "/admin/templates", icon: "Icon12", permission: "templates.manage", built: true },
    ],
  },
  {
    label: "System",
    items: [
      { label: "Notifications", href: "/admin/notifications", icon: "Icon13", permission: "announcements.manage", built: true },
      { label: "Audit History", href: "/admin/audit", icon: "Icon14", permission: "audit.view", built: true },
      { label: "Gym Settings", href: "/admin/settings", icon: "Icon15", permission: "settings.manage", built: true },
    ],
  },
];

// Plans live under Memberships. Announcements still has no approved frame (FQ-13).
export const adminRouteRules: RouteRule[] = [
  ...adminNav.flatMap((group) => group.items.map(({ href, permission }) => ({ href, permission }))),
  { href: "/admin/plans", permission: "plans.manage" },
  { href: "/admin/announcements", permission: "announcements.manage" },
];

/** The groups and items this user's permissions allow; empty groups are dropped. */
export function visibleAdminNav(permissions: readonly PermissionKey[]): AdminNavGroup[] {
  return adminNav.map((g) => ({ ...g, items: g.items.filter((i) => permissions.includes(i.permission)) })).filter((g) => g.items.length > 0);
}

/** The page title for the top bar: the most specific nav item for the path. */
export function adminTitleFor(path: string): string {
  if (path === "/admin/plans") return "Plans catalogue";
  if (path === "/admin/members/add") return "Add member";
  let best: AdminNavItem | null = null;
  for (const item of adminNav.flatMap((g) => g.items)) {
    if ((path === item.href || path.startsWith(`${item.href}/`)) && (!best || item.href.length > best.href.length)) best = item;
  }
  return best?.label ?? "Admin";
}
