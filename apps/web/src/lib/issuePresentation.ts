import type { IssueStatus, Schedule } from '@jalrakshak/contracts';
export const nextAction: Record<IssueStatus, string> = {
  reported: 'Acknowledge', acknowledged: 'Assign operator', assigned: 'Start work', in_progress: 'Resolve issue', resolved: 'View details',
};
export function reportAge(value: string, now = Date.now()) {
  const minutes = Math.max(0, Math.floor((now - new Date(value).getTime()) / 60000));
  if (minutes < 1) return 'Just reported';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return `${Math.floor(minutes / 1440)}d ago`;
}
export function scheduleStart(schedule: Schedule) { return new Date(`${schedule.date}T${schedule.startTime}:00+05:30`).getTime(); }
export function scheduleEnd(schedule: Schedule) { return new Date(`${schedule.date}T${schedule.endTime}:00+05:30`).getTime(); }
export function nextSupply(schedules: Schedule[], now = Date.now()) {
  return schedules.filter(s => scheduleEnd(s) > now).sort((a, b) => scheduleStart(a) - scheduleStart(b))[0];
}
