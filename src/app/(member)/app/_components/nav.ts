// Member app navigation (MEMBER-APPLICATION §2, COMPONENT-SYSTEM §3). Members aren't a staff role,
// so nothing here needs a permission: the session gate only checks that the user is a member.
// `built: false` items show as "Not built yet" and never link to an unfinished route (F9).

import { CalendarCheck, ChartSpline, CircleUser, Dumbbell, House, type LucideIcon } from "lucide-react";

export interface MemberNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  built: boolean;
}

/** The five bottom-bar tabs. */
export const memberTabs: MemberNavItem[] = [
  { label: "Home", href: "/app", icon: House, built: true },
  { label: "Workout", href: "/app/workout", icon: Dumbbell, built: true },
  { label: "Progress", href: "/app/progress", icon: ChartSpline, built: false },
  { label: "Attendance", href: "/app/attendance", icon: CalendarCheck, built: false },
  { label: "Profile", href: "/app/profile", icon: CircleUser, built: false },
];

/** A drawer row. Its icon lives with the drawer, which loads on first open (C-63). */
export type DrawerItem = Omit<MemberNavItem, "icon">;

/** The drawer, grouped (COMPONENT-SYSTEM § AppDrawer). Sign out is added by the drawer itself. */
export const drawerGroups: { label: string; items: DrawerItem[] }[] = [
  {
    label: "Membership",
    items: [{ label: "Membership & card", href: "/app/membership", built: false }],
  },
  {
    label: "Training",
    items: [
      { label: "Workout library", href: "/app/library", built: false },
      { label: "Workout history", href: "/app/workout/history", built: false },
      { label: "Personal records", href: "/app/progress/records", built: false },
      { label: "Body metrics", href: "/app/progress/body", built: false },
      { label: "Achievements", href: "/app/achievements", built: false },
      { label: "Goals", href: "/app/goals", built: false },
    ],
  },
  {
    label: "Updates",
    items: [
      { label: "Notifications", href: "/app/notifications", built: false },
      { label: "Announcements", href: "/app/announcements", built: false },
    ],
  },
  {
    label: "Account",
    items: [
      { label: "Settings", href: "/app/settings", built: false },
      { label: "Help", href: "/app/help", built: false },
    ],
  },
];

/** Whether `path` is `href` or a screen inside it (`/app/workout/day/…` is in Workout). Home matches only itself. */
export const isWithin = (path: string, href: string): boolean => path === href || (href !== "/app" && path.startsWith(`${href}/`));

/**
 * The top-bar title: the tab or drawer item for the path, else the app name. A drill-in screen
 * takes its section's title; the most specific match wins (`/app/workout/history` is "Workout history").
 */
export function memberTitleFor(path: string): string {
  const all = [...memberTabs, ...drawerGroups.flatMap((g) => g.items)];
  const matches = all.filter((i) => isWithin(path, i.href)).sort((a, b) => b.href.length - a.href.length);
  return matches[0]?.label ?? "MuscleHub";
}
