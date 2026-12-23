import type { TrainingService } from "./training";
import type { TrainerService } from "./trainer";
// The full set of services one data source provides (FRONTEND-DATA-STRATEGY §3). This is a type,
// not a re-export barrel: feature data layers depend on it to receive an implementation, while
// schemas and input types are imported from each contract file directly.
//
// Phase 1A demo services (C-49): auth, permissions, gym, members, plans, memberships, payments,
// attendance, leads (F2b–F2e), plus progress.memberStreaks (C-62) and the member-facing part of
// workouts (C-65) for the member app. Contract only until their feature milestones: the rest of
// workouts (library browse, favourites, plan assignment, records) and progress, expenses,
// reports (F8), notifications, audit (F10). PublicSiteService is separate: it runs
// on the server with deterministic data and is never part of browser demo state.

import type { AttendanceService } from "./attendance";
import type { AuditService } from "./audit";
import type { AuthService } from "./auth";
import type { ExpensesService } from "./expenses";
import type { GymService } from "./gym";
import type { LeadsService } from "./leads";
import type { MemberAccountService } from "./member-account";
import type { MembersService } from "./members";
import type { MembershipsService } from "./memberships";
import type { NotificationsService } from "./notifications";
import type { PaymentsService } from "./payments";
import type { PermissionsService } from "./permissions";
import type { PlansService } from "./plans";
import type { ProgressService } from "./progress";
import type { ReportsService } from "./reports";
import type { WorkoutsService } from "./workouts";

export interface Services {
  auth: AuthService;
  permissions: PermissionsService;
  gym: GymService;
  members: MembersService;
  training: TrainingService;
  trainer: TrainerService;
  memberAccount: MemberAccountService;
  plans: PlansService;
  memberships: MembershipsService;
  payments: PaymentsService;
  attendance: AttendanceService;
  leads: LeadsService;
  workouts: WorkoutsService;
  progress: ProgressService;
  expenses: ExpensesService;
  notifications: NotificationsService;
  reports: ReportsService;
  audit: AuditService;
}

/** The services with a Phase 1A demo implementation (C-49). */
export type DemoServiceName = "auth" | "permissions" | "gym" | "members" | "plans" | "memberships" | "payments" | "attendance" | "leads" | "memberAccount" | "training" | "trainer";
/** Contract only in Phase 1A; their demo implementations come with F8–F10. */
export type ContractOnlyServiceName = Exclude<keyof Services, DemoServiceName>;
