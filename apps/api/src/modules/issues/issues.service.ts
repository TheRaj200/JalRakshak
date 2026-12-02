import type { CreateIssueInput, UpdateIssueInput, User, Issue, IssueStatus, PageQuery } from '@jalrakshak/contracts';
import type { issuesRepository } from './issues.repository';
import type { areasRepository } from '../areas/areas.repository';
import type { authRepository } from '../auth/auth.repository';
import { assertAreaAccess } from '../../lib/access';
import { AppError } from '../../lib/errors';

const nextStatus: Partial<Record<IssueStatus, IssueStatus>> = { reported: 'acknowledged', acknowledged: 'assigned', assigned: 'in_progress', in_progress: 'resolved' };
const toPublic = ({ reporterId: _reporterId, ...issue }: Issue & { reporterId: string }): Issue => issue;
function assertCanRead(user: User, issue: Issue & { reporterId: string }) {
  if (user.role === 'resident') {
    if (issue.reporterId !== user.id) throw new AppError(404, 'ISSUE_NOT_FOUND', 'Issue not found.');
  } else { assertAreaAccess(user, issue.areaId); }
}
export function issuesService(repo: ReturnType<typeof issuesRepository>, areas: ReturnType<typeof areasRepository>, auth: ReturnType<typeof authRepository>) {
  return {
    async list(user: User, filters: PageQuery & { areaId?: string; status?: string }) { const result = await repo.list(user, filters); return { ...result, issues: result.issues.map(toPublic) }; },
    async detail(user: User, id: string) {
      const issue = await repo.find(id);
      if (!issue) throw new AppError(404, 'ISSUE_NOT_FOUND', 'Issue not found.');
      assertCanRead(user, issue);
      return { issue: toPublic(issue), events: await repo.events(id) };
    },
    async create(user: User, input: CreateIssueInput) {
      if (user.role !== 'resident') throw new AppError(403, 'RESIDENT_REQUIRED', 'Use a resident account to submit a report.');
      if (!(await areas.exists(input.areaId))) throw new AppError(404, 'AREA_NOT_FOUND', 'Area not found.');
      const id = crypto.randomUUID(); const now = new Date().toISOString();
      const reference = `JR-${id.slice(0, 8).toUpperCase()}`;
      await repo.transaction(async tx => {
        await tx.create(id, reference, input, user.id, now);
        await tx.addEvent(id, 'reported', 'Resident report received. Awaiting operator review.', user.id, now);
      });
      return { id, reference };
    },
    async update(user: User, id: string, input: UpdateIssueInput) {
      // Validate inside the write transaction so competing updates cannot skip a step.
      await repo.transaction(async tx => {
        const issue = await tx.find(id);
        if (!issue) throw new AppError(404, 'ISSUE_NOT_FOUND', 'Issue not found.');
        assertAreaAccess(user, issue.areaId);
        if (nextStatus[issue.status] !== input.status) throw new AppError(409, 'INVALID_TRANSITION', 'This status change is not allowed. Refresh the issue and follow the next step.');
        let assigneeId = issue.assigneeId;
        if (input.status === 'assigned') {
          if (!input.assigneeId) throw new AppError(400, 'ASSIGNEE_REQUIRED', 'Select an operator.');
          const assignees = await auth.operators(issue.areaId);
          if (!assignees.some(a => a.id === input.assigneeId)) throw new AppError(400, 'INVALID_ASSIGNEE', 'Choose an operator assigned to this area.');
          assigneeId = input.assigneeId;
        } else if (input.assigneeId) throw new AppError(400, 'INVALID_ASSIGNEE', 'Assign an operator during the assignment step.');
        const now = new Date().toISOString();
        await tx.update(id, input.status, assigneeId, now);
        await tx.addEvent(id, input.status, input.note, user.id, now);
      });
    },
  };
}
