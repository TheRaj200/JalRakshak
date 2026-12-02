<script lang="ts">
  import type { Dashboard, Issue, Schedule, User } from '@jalrakshak/contracts';
  import { formatDate, formatTime, todayIST } from '../lib/format';
  import AreaChart from '../lib/components/AreaChart.svelte';
  import IssueTable from '../features/issues/IssueTable.svelte';
  import Icon from '../lib/components/Icon.svelte';
  export let dashboard: Dashboard;
  export let issues: Issue[];
  export let schedules: Schedule[];
  export let user: User;
  export let statsOnly = false;
  $: metrics = [ { label: 'Total reports', value: dashboard.total, icon: 'report', detail: 'Across selected areas' }, { label: 'Open issues', value: dashboard.open, icon: 'clock', detail: 'Awaiting resolution' }, { label: 'Work in progress', value: dashboard.inProgress, icon: 'tool', detail: 'Included in open issues' }, { label: 'Resolved', value: dashboard.resolved, icon: 'circleCheck', detail: 'Completed repairs' } ];
</script>
<div class="metrics-grid">{#each metrics as metric}<section class="metric-card" class:metric-resolved={metric.icon === 'circleCheck'}><div class="metric-top"><span>{metric.label}</span><Icon name={metric.icon} size={18} /></div><strong>{metric.value}</strong><p>{metric.detail}</p></section>{/each}</div>
<div class:overview-columns={!statsOnly}>
  <section class="panel"><div class="panel-heading"><div><h2>Issues by area</h2><p>Open and resolved resident reports</p></div><span class="subtle-label">All time</span></div><div class="panel-padding"><AreaChart areas={dashboard.areas} /></div></section>
  {#if !statsOnly}<section class="panel"><div class="panel-heading"><div><h2>Supply schedule</h2><p>Upcoming windows · IST</p></div><a class="text-button" href={`#/${user.role}/schedules`}>View all</a></div><div class="schedule-preview">{#each schedules.slice(0, 3) as schedule}<div class="schedule-preview-row"><span class="schedule-icon"><Icon name="drop" size={19} /></span><div><strong>{schedule.areaName}</strong><p>{formatTime(schedule.startTime)} – {formatTime(schedule.endTime)}</p></div><span class="subtle-label">{schedule.date === todayIST() ? 'Today' : formatDate(schedule.date)}</span></div>{:else}<div class="empty-state"><strong>No upcoming windows</strong><p>Published schedules will appear here.</p></div>{/each}</div></section>{/if}
</div>
{#if !statsOnly}<section class="panel mt-6"><div class="panel-heading"><div><h2>{user.role === 'resident' ? 'My recent issues' : 'Recent reports'}</h2><p>Resident submissions · Unverified</p></div><a class="text-button" href={`#/${user.role}/${user.role === 'operator' ? 'queue' : 'issues'}`}>View all</a></div><IssueTable {issues} role={user.role} compact /></section>{/if}
