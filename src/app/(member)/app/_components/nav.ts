// Member app navigation (F5, Figma component set 20:1161 "App Drawer"): one system, a floating
// glass dock (launcher · current section · QR) that expands into a frosted menu of six
// destinations and five secondary links. Members aren't a staff role, so nothing here needs a
// permission: the session gate only checks that the user is a member. Destinations that aren't
// built yet open the shared "Not built yet" page (`/app/[section]`), so no item is ever dead.

import { CalendarCheck, ChartLine, CreditCard, Dumbbell, House, User, type LucideIcon } from "lucide-react";

export interface MemberDestination {
  label: string;
  href: string;
  icon: LucideIcon;
}

/** The menu's six tiles (Figma 20:597), in order. The dock shows the one you are in. */
export const memberDestinations: MemberDestination[] = [
  { label: "Home", href: "/app", icon: House },
  { label: "Workouts", href: "/app/workout", icon: Dumbbell },
  { label: "Progress", href: "/app/progress", icon: ChartLine },
  { label: "Attendance", href: "/app/attendance", icon: CalendarCheck },
  { label: "Membership", href: "/app/membership", icon: CreditCard },
  { label: "Profile", href: "/app/profile", icon: User },
];

/** The menu's secondary rows (Figma 20:597). Their icons load with the menu (C-63). */
export const memberLinks: { label: string; href: string }[] = [
  { label: "Personal training", href: "/app/training" },
  { label: "Exercise library", href: "/app/library" },
  { label: "Workout history", href: "/app/history" },
  { label: "Streaks & milestones", href: "/app/streaks" },
  { label: "Settings", href: "/app/settings" },
];

/**
 * Screens a member can reach that are not built yet (F5). Each opens `/app/[section]`, which says
 * so, instead of a dead link or a 404. `figma` is the frame it will be built from (docs only).
 */
export const unbuiltSections: Record<string, { title: string; figma: string }> = {
  progress: { title: "Progress", figma: "Progress (Figma section 16:60)" },
  attendance: { title: "Attendance", figma: "Attendance calendar (Figma 26:1702)" },
  membership: { title: "Membership", figma: "Membership (Figma 61:3487)" },
  profile: { title: "Profile", figma: "Profile (Figma 27:1865)" },
  training: { title: "Personal training", figma: "Personal training (Figma section 358:49365)" },
  library: { title: "Exercise library", figma: "Exercise library (Figma 137:4831)" },
  history: { title: "Workout history", figma: "Workout history (Figma section 16:59)" },
  streaks: { title: "Streaks & milestones", figma: "Streaks & milestones (Figma 66:4298)" },
  settings: { title: "Settings", figma: "Settings (Figma section 16:61)" },
  notifications: { title: "Notifications", figma: "Notifications (Figma 27:2240)" },
  insights: { title: "Insights", figma: "Insights (Figma 67:4425)" },
  schedule: { title: "Workout schedule", figma: "Edit my schedule (Figma 171:7158)" },
  qr: { title: "Check-in QR", figma: "Secure QR (Figma 51:2955)" },
};

/** Whether `path` is `href` or a screen inside it (`/app/workout/day/…` is in Workouts). Home matches only itself. */
export const isWithin = (path: string, href: string): boolean => path === href || (href !== "/app" && path.startsWith(`${href}/`));

/** The destination the dock shows for `path`, or null on a secondary screen (library, settings…). */
export const destinationFor = (path: string): MemberDestination | null => memberDestinations.find((d) => isWithin(path, d.href)) ?? null;

/** The page title for `path`: its destination, its secondary link, else the app name. */
export function memberTitleFor(path: string): string {
  const all = [...memberDestinations, ...memberLinks, ...Object.entries(unbuiltSections).map(([key, s]) => ({ label: s.title, href: `/app/${key}` }))];
  const matches = all.filter((i) => isWithin(path, i.href)).sort((a, b) => b.href.length - a.href.length);
  return matches[0]?.label ?? "MuscleHub";
}
