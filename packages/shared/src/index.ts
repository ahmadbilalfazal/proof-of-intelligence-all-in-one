import { z } from "zod";

export const USER_ROLES = ["USER", "RECRUITER", "COMPANY_ADMIN", "MODERATOR", "ADMIN"] as const;
export const ONBOARDING_INTENTS = ["BUILD_PROFILE", "OPEN_TO_WORK", "NETWORK", "CHALLENGES", "HIRE", "REPRESENT_COMPANY"] as const;
export const COMPANY_MEMBER_ROLES = ["OWNER", "ADMIN", "RECRUITER", "HIRING_MANAGER", "MEMBER"] as const;
export const ROOM_TYPES = ["PUBLIC", "PRIVATE", "INVITE_ONLY", "TOURNAMENT", "COMPANY_ASSESSMENT", "CLASSROOM", "RESEARCH"] as const;
export const WORKSPACE_PRESETS = ["GENERAL", "SOFTWARE_ENGINEERING", "DATA_ANALYSIS", "DESIGN_REVIEW", "BUSINESS_CASE", "HR_INTERVIEW", "SALES_INTERVIEW", "RESEARCH", "CUSTOM"] as const;
export const ROOM_TOOLS = ["VIDEO", "CHAT", "NOTES", "WHITEBOARD", "CODE"] as const;
export const JOB_STATUSES = ["DRAFT", "OPEN", "CLOSED", "ARCHIVED"] as const;
export const APPLICATION_STATUSES = ["APPLIED", "REVIEWING", "PROOF_SESSION", "FINAL_REVIEW", "OFFER", "HIRED", "REJECTED", "WITHDRAWN"] as const;
export const WORKPLACE_TYPES = ["ONSITE", "HYBRID", "REMOTE"] as const;
export const EMPLOYMENT_TYPES = ["FULL_TIME", "PART_TIME", "CONTRACT", "INTERNSHIP", "TEMPORARY"] as const;
export const METRIC_KEYS = [
  "problemSolving", "logicalThinking", "creativity", "leadership", "communication",
  "consistency", "adaptability", "accuracy", "efficiency", "learningSpeed", "pressureHandling"
] as const;

export type UserRole = typeof USER_ROLES[number];
export type OnboardingIntent = typeof ONBOARDING_INTENTS[number];
export type CompanyMemberRole = typeof COMPANY_MEMBER_ROLES[number];
export type RoomType = typeof ROOM_TYPES[number];
export type WorkspacePreset = typeof WORKSPACE_PRESETS[number];
export type RoomTool = typeof ROOM_TOOLS[number];
export type JobStatus = typeof JOB_STATUSES[number];
export type ApplicationStatus = typeof APPLICATION_STATUSES[number];
export type WorkplaceType = typeof WORKPLACE_TYPES[number];
export type EmploymentType = typeof EMPLOYMENT_TYPES[number];
export type MetricKey = typeof METRIC_KEYS[number];

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().email().transform((value) => value.toLowerCase()),
  password: z.string().min(10).max(128).regex(/[A-Z]/, "An uppercase letter is required").regex(/[a-z]/, "A lowercase letter is required").regex(/[0-9]/, "A number is required")
});

export const loginSchema = z.object({
  email: z.string().email().transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128),
  totpCode: z.string().regex(/^\d{6}$/).optional()
});

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  headline: z.string().trim().max(120).nullable().optional(),
  biography: z.string().trim().max(3000).nullable().optional(),
  avatarUrl: z.string().url().nullable().optional(),
  location: z.string().trim().max(120).nullable().optional(),
  country: z.string().trim().max(80).nullable().optional(),
  industry: z.string().trim().max(100).nullable().optional(),
  currentTitle: z.string().trim().max(120).nullable().optional(),
  currentCompany: z.string().trim().max(160).nullable().optional(),
  isStudent: z.boolean().optional(),
  openToWork: z.boolean().optional(),
  university: z.string().trim().max(160).nullable().optional(),
  website: z.string().url().nullable().optional(),
  githubUrl: z.string().url().nullable().optional(),
  linkedinUrl: z.string().url().nullable().optional()
});

export const onboardingSchema = z.object({
  name: z.string().trim().min(2).max(80),
  headline: z.string().trim().min(3).max(120),
  avatarUrl: z.string().url().nullable().optional(),
  location: z.string().trim().min(2).max(120),
  country: z.string().trim().max(80).nullable().optional(),
  industry: z.string().trim().min(2).max(100),
  currentTitle: z.string().trim().max(120).nullable().optional(),
  currentCompany: z.string().trim().max(160).nullable().optional(),
  isStudent: z.boolean().default(false),
  university: z.string().trim().max(160).nullable().optional(),
  biography: z.string().trim().max(3000).nullable().optional(),
  website: z.string().url().nullable().optional(),
  githubUrl: z.string().url().nullable().optional(),
  linkedinUrl: z.string().url().nullable().optional(),
  skills: z.array(z.object({
    name: z.string().trim().min(1).max(80),
    level: z.number().int().min(1).max(5).default(3)
  })).min(1).max(20),
  intents: z.array(z.enum(ONBOARDING_INTENTS)).min(1).max(6)
}).superRefine((value, context) => {
  if (value.isStudent && !value.university) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["university"],
      message: "Add your university or school"
    });
  }
});

export const opportunityPreferencesSchema = z.object({
  openToWork: z.boolean(),
  desiredRoles: z.array(z.string().trim().min(1).max(120)).max(12).default([]),
  locations: z.array(z.string().trim().min(1).max(120)).max(12).default([]),
  workplaceTypes: z.array(z.enum(WORKPLACE_TYPES)).max(3).default([]),
  employmentTypes: z.array(z.enum(EMPLOYMENT_TYPES)).max(5).default([]),
  noticePeriod: z.string().trim().max(80).nullable().optional(),
  salaryMin: z.number().int().nonnegative().nullable().optional(),
  salaryCurrency: z.string().trim().length(3).transform((value) => value.toUpperCase()).nullable().optional()
});

export const experienceSchema = z.object({
  company: z.string().trim().min(2).max(160),
  title: z.string().trim().min(2).max(140),
  description: z.string().trim().max(4000).nullable().optional(),
  employmentType: z.string().trim().max(80).nullable().optional(),
  location: z.string().trim().max(140).nullable().optional(),
  startDate: z.string().datetime(),
  endDate: z.string().datetime().nullable().optional(),
  current: z.boolean().default(false)
}).superRefine((value, context) => {
  if (value.current && value.endDate) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["endDate"],
      message: "A current position cannot have an end date"
    });
  }
  if (value.endDate && new Date(value.endDate) < new Date(value.startDate)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["endDate"],
      message: "End date must be after start date"
    });
  }
});

export const educationSchema = z.object({
  institution: z.string().trim().min(2).max(180),
  degree: z.string().trim().min(2).max(160),
  field: z.string().trim().max(160).nullable().optional(),
  grade: z.string().trim().max(80).nullable().optional(),
  activities: z.string().trim().max(2000).nullable().optional(),
  description: z.string().trim().max(3000).nullable().optional(),
  startDate: z.string().datetime(),
  endDate: z.string().datetime().nullable().optional()
}).superRefine((value, context) => {
  if (value.endDate && new Date(value.endDate) < new Date(value.startDate)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["endDate"],
      message: "End date must be after start date"
    });
  }
});

export const projectSchema = z.object({
  name: z.string().trim().min(2).max(160),
  subtitle: z.string().trim().max(200).nullable().optional(),
  description: z.string().trim().min(10).max(5000),
  url: z.string().url().nullable().optional(),
  repoUrl: z.string().url().nullable().optional(),
  imageUrl: z.string().url().nullable().optional(),
  startDate: z.string().datetime().nullable().optional(),
  endDate: z.string().datetime().nullable().optional()
}).superRefine((value, context) => {
  if (value.startDate && value.endDate && new Date(value.endDate) < new Date(value.startDate)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["endDate"],
      message: "End date must be after start date"
    });
  }
});

export const achievementSchema = z.object({
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().max(3000).nullable().optional(),
  type: z.enum(["ACHIEVEMENT", "CERTIFICATION", "AWARD", "PUBLICATION"]).default("ACHIEVEMENT"),
  issuer: z.string().trim().max(180).nullable().optional(),
  credentialId: z.string().trim().max(180).nullable().optional(),
  url: z.string().url().nullable().optional(),
  occurredAt: z.string().datetime(),
  expiresAt: z.string().datetime().nullable().optional()
});

export const featuredItemSchema = z.object({
  type: z.enum(["PROJECT", "ACHIEVEMENT", "PROOF", "LINK"]),
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().max(1200).nullable().optional(),
  url: z.string().url().nullable().optional(),
  referenceId: z.string().trim().max(100).nullable().optional(),
  sortOrder: z.number().int().min(0).max(20).default(0)
});

export const companyProfileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  tagline: z.string().trim().max(160).nullable().optional(),
  description: z.string().trim().max(4000).nullable().optional(),
  logoUrl: z.string().url().nullable().optional(),
  coverUrl: z.string().url().nullable().optional(),
  website: z.string().url().nullable().optional(),
  industry: z.string().trim().max(100).nullable().optional(),
  headquarters: z.string().trim().max(160).nullable().optional(),
  companySize: z.string().trim().max(60).nullable().optional(),
  foundedYear: z.number().int().min(1800).max(2100).nullable().optional()
});

export const createRoomSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().max(2000).optional().default(""),
  type: z.enum(["INVITE_ONLY", "COMPANY_ASSESSMENT"]).default("INVITE_ONLY"),
  industry: z.string().trim().min(2).max(80).default("General"),
  workspacePreset: z.enum(WORKSPACE_PRESETS).default("GENERAL"),
  enabledTools: z.array(z.enum(ROOM_TOOLS)).min(1).max(5),
  capacity: z.number().int().min(2).max(200).default(12),
  allowSpectators: z.boolean().default(false),
  challengeId: z.string().trim().min(1).max(80).optional(),
  companyId: z.string().trim().min(1).max(80).optional(),
  scheduledFor: z.string().datetime().nullable().optional(),
  invitedEmails: z.array(z.string().email().transform((value) => value.toLowerCase())).min(1).max(50)
}).superRefine((value, context) => {
  if (!value.enabledTools.some((tool) => ["NOTES", "WHITEBOARD", "CODE"].includes(tool))) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["enabledTools"],
      message: "A session needs at least one working surface: notes, whiteboard, or code"
    });
  }
});

export const joinRoomSchema = z.object({
  accessCode: z.string().max(64).optional(),
  inviteToken: z.string().max(256).optional(),
  asSpectator: z.boolean().default(false)
});

const jobFieldsSchema = z.object({
  companyId: z.string().trim().min(1).max(80),
  title: z.string().trim().min(3).max(140),
  description: z.string().trim().min(40).max(15000),
  location: z.string().trim().min(2).max(140),
  country: z.string().trim().max(80).nullable().optional(),
  workplaceType: z.enum(WORKPLACE_TYPES),
  employmentType: z.enum(EMPLOYMENT_TYPES),
  seniority: z.string().trim().max(80).nullable().optional(),
  salaryMin: z.number().int().nonnegative().nullable().optional(),
  salaryMax: z.number().int().nonnegative().nullable().optional(),
  salaryCurrency: z.string().trim().length(3).transform((value) => value.toUpperCase()).nullable().optional(),
  skills: z.array(z.string().trim().min(1).max(80)).max(25).default([]),
  closesAt: z.string().datetime().nullable().optional(),
  status: z.enum(["DRAFT", "OPEN"]).default("DRAFT")
});

function validateSalaryRange(
  value: { salaryMin?: number | null; salaryMax?: number | null },
  context: z.RefinementCtx,
) {
  if (value.salaryMin != null && value.salaryMax != null && value.salaryMax < value.salaryMin) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["salaryMax"],
      message: "Maximum salary must be greater than or equal to minimum salary"
    });
  }
}

export const createJobSchema = jobFieldsSchema.superRefine(validateSalaryRange);

export const updateJobSchema = jobFieldsSchema
  .omit({ companyId: true, status: true })
  .partial()
  .extend({ status: z.enum(JOB_STATUSES).optional() })
  .superRefine(validateSalaryRange);

export const applyToJobSchema = z.object({
  coverNote: z.string().trim().max(2500).nullable().optional()
});

export const updateApplicationSchema = z.object({
  status: z.enum(APPLICATION_STATUSES),
  companyNotes: z.string().trim().max(4000).nullable().optional()
});

export const companyMemberInvitationSchema = z.object({
  email: z.string().email().transform((value) => value.toLowerCase()),
  role: z.enum(COMPANY_MEMBER_ROLES).default("MEMBER"),
  message: z.string().trim().max(1000).nullable().optional()
});

export const jobInvitationSchema = z.object({
  email: z.string().email().transform((value) => value.toLowerCase()),
  message: z.string().trim().max(1000).nullable().optional()
});

export const applicationSessionSchema = z.object({
  title: z.string().trim().min(3).max(120).optional(),
  description: z.string().trim().max(2000).optional().default(""),
  industry: z.string().trim().min(2).max(80).default("General"),
  workspacePreset: z.enum(WORKSPACE_PRESETS).default("GENERAL"),
  enabledTools: z.array(z.enum(ROOM_TOOLS)).min(1).max(5),
  scheduledFor: z.string().datetime().nullable().optional()
}).superRefine((value, context) => {
  if (!value.enabledTools.some((tool) => ["NOTES", "WHITEBOARD", "CODE"].includes(tool))) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["enabledTools"],
      message: "A session needs at least one working surface: notes, whiteboard, or code"
    });
  }
});

export const createPostSchema = z.object({content: z.string().trim().min(1).max(5000)});
export const createCommentSchema = z.object({content: z.string().trim().min(1).max(2000)});
export const createChallengeSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(20).max(10000),
  category: z.string().trim().min(2).max(60),
  difficulty: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED", "EXPERT"]),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  sponsoredBy: z.string().trim().max(120).optional()
});

export const roomEventSchema = z.object({
  operationId: z.string().uuid(),
  type: z.enum(["CHAT", "REACTION", "CURSOR", "WHITEBOARD", "CODE_UPDATE", "NOTES_UPDATE", "TIMER", "MODERATION", "MEDIA_SIGNAL"]),
  payload: z.record(z.unknown()).refine((value) => JSON.stringify(value).length <= 100_000, "Payload is too large")
});

export interface AuthUser { id: string; name: string; email: string; role: UserRole; avatarUrl: string | null; verified: boolean; onboarded: boolean; }
export interface AccessTokenPayload { sub: string; role: UserRole; sessionId: string; type: "access"; }
export interface RefreshTokenPayload { sub: string; sessionId: string; familyId: string; type: "refresh"; }
export interface ApiResponse<T> { data: T; requestId: string; }
export interface ApiError { error: {code: string; message: string; details?: unknown}; requestId: string; }

export const scoreReportSchema = z.object({
  summary: z.string().min(20).max(5000),
  strengths: z.array(z.string().min(3).max(300)).max(10),
  weaknesses: z.array(z.string().min(3).max(300)).max(10),
  mistakes: z.array(z.string().min(3).max(300)).max(10),
  suggestions: z.array(z.string().min(3).max(300)).max(10),
  improvementPlan: z.array(z.string().min(3).max(300)).max(12),
  confidence: z.number().min(0).max(100),
  metrics: z.object(Object.fromEntries(METRIC_KEYS.map((key) => [key, z.number().min(0).max(100)])) as Record<MetricKey, z.ZodNumber>)
});
export type ScoreReport = z.infer<typeof scoreReportSchema>;
