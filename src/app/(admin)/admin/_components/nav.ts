// Admin navigation (ADMIN-DASHBOARD §2, COMPONENT-SYSTEM § AdminSidebar). Each item names the
// permission it needs (AUTHORIZATION-AND-PERMISSIONS §3, the F2 matrix): the sidebar hides what the
// role can't use, and the same list decides which routes show the 403 view. `built: false` items
// show as "Not built yet" and never link to an unfinished route.

import {
  BookOpen,
  CalendarCheck,
  ChartColumn,
  ClipboardList,
  CreditCard,
  Dumbbell,
  IdCard,
  LayoutDashboard,
  Megaphone,
  ReceiptIndianRupee,
  ScanLine,
  ScrollText,
  Settings,
  UserPlus,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { RouteRule } from "@/features/auth/access";
import type { PermissionKey } from "@/lib/permissions/keys";

export interface AdminNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  permission: PermissionKey;
  built: boolean;
}

export interface AdminNavGroup {
  label: string | null;
  items: AdminNavItem[];
}

export const adminNav: AdminNavGroup[] = [
  { label: null, items: [{ label: "Overview", href: "/admin", icon: LayoutDashboard, permission: "dashboard.operational", built: true }] },
  {
    label: "Front desk",
    items: [
      // The route exists as the receptionist's "coming soon" landing; the item stays disabled until F7.
      { label: "Scanner", href: "/admin/scanner", icon: ScanLine, permission: "attendance.scan", built: false },
      { label: "Attendance", href: "/admin/attendance", icon: CalendarCheck, permission: "attendance.view", built: false },
    ],
  },
  {
    label: "People",
    items: [
      { label: "Members", href: "/admin/members", icon: Users, permission: "members.view", built: false },
      { label: "Leads", href: "/admin/leads", icon: UserPlus, permission: "leads.view", built: false },
    ],
  },
  {
    label: "Business",
    items: [
      { label: "Memberships", href: "/admin/memberships", icon: IdCard, permission: "memberships.view", built: false },
      { label: "Plans", href: "/admin/plans", icon: ClipboardList, permission: "plans.manage", built: false },
      { label: "Payments", href: "/admin/payments", icon: CreditCard, permission: "payments.view_all", built: false },
      { label: "Expenses", href: "/admin/expenses", icon: ReceiptIndianRupee, permission: "expenses.manage", built: false },
      // Receptionists see operational reports (F2 matrix: reports.operational); money reports need reports.financial.
      { label: "Reports", href: "/admin/reports", icon: ChartColumn, permission: "reports.operational", built: false },
    ],
  },
  {
    label: "Content",
    items: [
      { label: "Exercises", href: "/admin/exercises", icon: Dumbbell, permission: "exercises.manage", built: false },
      { label: "Templates", href: "/admin/templates", icon: BookOpen, permission: "templates.manage", built: false },
      { label: "Announcements", href: "/admin/announcements", icon: Megaphone, permission: "announcements.manage", built: false },
    ],
  },
  {
    label: "System",
    items: [
      { label: "Settings", href: "/admin/settings", icon: Settings, permission: "settings.manage", built: false },
      { label: "Staff", href: "/admin/staff", icon: UsersRound, permission: "staff.manage", built: false },
      { label: "Audit log", href: "/admin/audit", icon: ScrollText, permission: "audit.view", built: false },
    ],
  },
];

/** Route rules for the session gate: serialisable, so the server layout can pass them down. */
export const adminRouteRules: RouteRule[] = adminNav.flatMap((g) => g.items.map(({ href, permission }) => ({ href, permission })));

/** The groups and items this user's permissions allow; empty groups are dropped. */
export function visibleAdminNav(permissions: readonly PermissionKey[]): AdminNavGroup[] {
  return adminNav.map((g) => ({ ...g, items: g.items.filter((i) => permissions.includes(i.permission)) })).filter((g) => g.items.length > 0);
}

/** The page title for the top bar: the most specific nav item for the path. */
export function adminTitleFor(path: string): string {
  let best: AdminNavItem | null = null;
  for (const item of adminNav.flatMap((g) => g.items)) {
    if ((path === item.href || path.startsWith(`${item.href}/`)) && (!best || item.href.length > best.href.length)) best = item;
  }
  return best?.label ?? "Admin";
}
