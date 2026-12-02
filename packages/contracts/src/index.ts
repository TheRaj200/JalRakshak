import { z } from 'zod';

export const roles = ['resident', 'operator', 'admin'] as const;
export const issueTypes = ['leak', 'low_pressure', 'missed_supply'] as const;
export const issueStatuses = ['reported', 'acknowledged', 'assigned', 'in_progress', 'resolved'] as const;
export type Role = typeof roles[number];
export type IssueStatus = typeof issueStatuses[number];
export type IssueType = typeof issueTypes[number];
export const typeLabels: Record<IssueType, string> = { leak: 'Water leak', low_pressure: 'Low pressure', missed_supply: 'Missed supply' };
export const statusLabels: Record<IssueStatus, string> = { reported: 'Reported', acknowledged: 'Acknowledged', assigned: 'Assigned', in_progress: 'In progress', resolved: 'Resolved' };

const emailSchema = z.string().trim().max(254).pipe(z.email()).transform(s => s.toLowerCase());
const passwordSchema = z.string().min(10, 'Use at least 10 characters.').max(128).refine(v => v.trim().length > 0, 'Password cannot contain only spaces.');
const idSchema = z.string().trim().min(1, 'Choose a valid option.').max(80);
export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) });
export const createIssueSchema = z.object({
  areaId: idSchema,
  type: z.enum(issueTypes),
  location: z.string().trim().min(3, 'Add a nearby landmark.').max(180),
  description: z.string().trim().min(10, 'Please add at least 10 characters.').max(2000),
});
export const updateIssueSchema = z.object({
  status: z.enum(issueStatuses),
  note: z.string().trim().min(3, 'Add a short progress note.').max(1000),
  assigneeId: idSchema.optional(),
});
export const createScheduleSchema = z.object({
  areaId: idSchema,
  date: z.iso.date(),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  note: z.string().trim().max(500).default(''),
}).refine(v => v.endTime > v.startTime, { message: 'End time must be after start time (same day).', path: ['endTime'] });

export type CreateIssueInput = z.infer<typeof createIssueSchema>;
export type UpdateIssueInput = z.infer<typeof updateIssueSchema>;
export type CreateScheduleInput = z.infer<typeof createScheduleSchema>;
export interface User { id: string; name: string; email: string; role: Role; areaIds: string[] }
export interface Area { id: string; name: string; ward: string }
export interface Schedule { id: string; areaId: string; areaName: string; date: string; startTime: string; endTime: string; note: string; updatedAt: string }
export interface Issue {
  id: string; reference: string; areaId: string; areaName: string; type: IssueType; location: string;
  description: string; status: IssueStatus; assigneeId: string | null; assigneeName: string | null;
  createdAt: string; updatedAt: string; reportSource: 'resident'; verification: 'unverified';
}
export interface IssueEvent { id: string; status: IssueStatus; note: string; actorName: string; createdAt: string }
export interface IssueDetail { issue: Issue; events: IssueEvent[] }
export interface AreaStats { areaId: string; areaName: string; open: number; resolved: number; inProgress: number }
export interface Dashboard { total: number; open: number; inProgress: number; resolved: number; areas: AreaStats[] }
export interface ApiErrorBody { error: { code: string; message: string } }
export const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
  search: z.string().trim().max(180).default(''),
});
export type PageQuery = z.infer<typeof pageQuerySchema>;
export const issueListQuerySchema = pageQuerySchema.extend({
  areaId: z.string().max(80).optional(),
  status: z.enum(issueStatuses).optional(),
  queue: z.enum(['all', 'open', 'unassigned']).default('all'),
  sort: z.enum(['newest', 'oldest', 'updated']).default('newest'),
});
export type IssueListQuery = z.infer<typeof issueListQuerySchema>;
export interface PageInfo { page: number; pageSize: number; total: number; totalPages: number }

export const registerSchema = z.object({ name: z.string().trim().min(2).max(100), email: emailSchema, password: passwordSchema });
export const saveUserSchema = z.object({
  name: z.string().trim().min(2).max(100), email: emailSchema,
  role: z.enum(roles), areaIds: z.array(idSchema).max(100).default([]),
  password: passwordSchema.optional(), active: z.boolean().default(true),
});
export const saveAreaSchema = z.object({ name: z.string().trim().min(2).max(100), ward: z.string().trim().min(1, 'Enter a ward.').max(60) });
export const settingsSchema = z.object({ communityName: z.string().trim().min(2).max(100), supportEmail: z.union([z.email().max(254), z.literal('')]), allowRegistration: z.boolean() });
export const qualitySchema = z.object({
  areaId: idSchema, sampleDate: z.iso.date(), labName: z.string().trim().min(2).max(180),
  reportReference: z.string().trim().min(2).max(180), finding: z.string().trim().min(10).max(2000),
  evidenceUrl: z.string().trim().max(1000).pipe(z.url()).refine(v => new URL(v).protocol === 'https:', 'Use an HTTPS evidence link.'),
});
export type SaveUserInput = z.infer<typeof saveUserSchema>;
export type SaveAreaInput = z.infer<typeof saveAreaSchema>;
export type Settings = z.infer<typeof settingsSchema>;
export type QualityInput = z.infer<typeof qualitySchema>;
export interface ManagedUser extends User { active: boolean }
export interface QualityResult extends QualityInput { id: string; areaName: string; status: 'draft' | 'confirmed'; createdAt: string; confirmedAt: string | null; confirmedBy: string | null }
export interface AuditEntry { id: string; actorName: string; action: string; entityType: string; entityId: string; detail: string; createdAt: string }

