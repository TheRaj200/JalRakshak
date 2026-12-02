import type { IssueStatus } from '@jalrakshak/contracts';

export const statusIcons: Record<IssueStatus, string> = {
  reported: 'report',
  acknowledged: 'check',
  assigned: 'user',
  in_progress: 'tool',
  resolved: 'circleCheck',
};
