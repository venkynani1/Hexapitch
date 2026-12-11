import type { Role } from "@prisma/client";

/** Every admin capability is a permission key. Super Admin always has all of them. */
export const PERMISSIONS = {
  "candidates.view": "View candidates",
  "candidates.manage": "Create, edit, import and invite candidates",
  "candidates.status": "Change official onboarding status",
  "groups.manage": "Manage candidate groups",
  "activities.manage": "Create and publish activities",
  "activities.host": "Host live sessions for assigned activities",
  "quizzes.manage": "Manage quizzes and question banks",
  "games.manage": "Register and configure games",
  "missions.manage": "Manage missions and surprise drops",
  "houses.manage": "Manage houses",
  "seasons.manage": "Manage seasons",
  "rewards.manage": "Manage rewards vault",
  "rewards.approve": "Approve and fulfil redemptions",
  "xp.adjust": "Manually adjust XP and HexaCoins",
  "learning.manage": "Manage learning resources",
  "evaluations.manage": "Manage rubrics and publish results",
  "evaluations.score": "Score assigned submissions",
  "community.moderate": "Moderate community",
  "communications.send": "Send announcements and emails",
  "communications.official": "Send official onboarding communications",
  "analytics.view": "View analytics and reports",
  "budgets.manage": "Manage budgets and expenses",
  "ai.use": "Use AI Engagement Studio",
  "admins.manage": "Manage admin users",
  "permissions.manage": "Change role permissions",
  "settings.manage": "Change platform settings and branding",
  "audit.view": "View audit logs",
} as const;

export type Permission = keyof typeof PERMISSIONS;
export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

export const DEFAULT_ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  SUPER_ADMIN: ALL_PERMISSIONS,
  ENGAGEMENT_ADMIN: [
    "candidates.view", "candidates.manage", "groups.manage", "activities.manage", "activities.host",
    "quizzes.manage", "games.manage", "missions.manage", "houses.manage", "seasons.manage", "rewards.manage",
    "rewards.approve", "learning.manage", "evaluations.manage", "community.moderate", "communications.send",
    "analytics.view", "ai.use", "budgets.manage",
  ],
  EVENT_HOST: ["activities.host"],
  EVALUATOR: ["evaluations.score"],
  CANDIDATE: [],
};

export const ADMIN_ROLES: Role[] = ["SUPER_ADMIN", "ENGAGEMENT_ADMIN", "EVENT_HOST", "EVALUATOR"];
export const isStaff = (role: Role) => role !== "CANDIDATE";

export const ROLE_LABEL: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  ENGAGEMENT_ADMIN: "Engagement Admin",
  EVENT_HOST: "Event Host",
  EVALUATOR: "Evaluator",
  CANDIDATE: "Segue Candidate",
};
