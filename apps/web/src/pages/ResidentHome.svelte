<script lang="ts">
  import { onMount } from 'svelte';
  import type { Dashboard, Issue, Schedule, User } from '@jalrakshak/contracts';
  import { formatDate, formatTime, formatDateTime, todayIST } from '../lib/format';
  import { nextSupply, scheduleStart } from '../lib/issuePresentation';
  import Icon from '../lib/components/Icon.svelte';
  import StatusBadge from '../lib/components/StatusBadge.svelte';
  import AreaChart from '../lib/components/AreaChart.svelte';
  import IssueTable from '../features/issues/IssueTable.svelte';
  export let dashboard: Dashboard;
  export let issues: Issue[];
  export let schedules: Schedule[];
  export let user: User;
  export let areaName = '';
  export let busy = false;
  let now = Date.now();
  $: supply = nextSupply(schedules, now);
  $: latest = issues[0];
  onMount(() => { const timer = setInterval(() => now = Date.now(), 60000); return () => clearInterval(timer); });
</script>
<div class="resident-priorities" aria-busy={busy}>
  <section class="supply-focus panel"><div class="focus-label"><Icon name="drop" size={20} /><span>{supply && scheduleStart(supply) <= now ? 'Current scheduled window' : 'Next published supply'}</span></div>
  {#if supply}<h2>{supply.areaName}</h2><p class="supply-time">{formatTime(supply.startTime)} <span>–</span> {formatTime(supply.endTime)}</p><p class="supply-date"><Icon name="calendar" size={16} />{supply.date === todayIST() ? 'Today · ' : ''}{formatDate(supply.date)} · IST</p>{#if supply.note}<p class="supply-note">{supply.note}</p>{/if}
  {:else}<h2>No upcoming window</h2><p class="focus-description">{areaName ? 'No remaining supply window is listed for ' + areaName + '.' : 'Your community has no upcoming supply window listed.'}</p>{/if}
  <div class="focus-footer"><span>{areaName || 'Choose an area above for your local schedule.'}</span><a class="row-action" href="#/resident/schedules">View schedule<Icon name="chevron" size={16} /></a></div></section>
  <section class="latest-focus panel"><div class="focus-label"><Icon name="report" size={19} /><span>Latest report update</span></div>
  {#if latest}<StatusBadge status={latest.status} /><h2>{latest.reference}</h2><p class="focus-description">{latest.location}</p><p class="helper">Updated <time datetime={latest.updatedAt}>{formatDateTime(latest.updatedAt)} IST</time></p><a class="button secondary" href={`#/resident/issues/${latest.id}`}>Track progress<Icon name="chevron" size={16} /></a>
  {:else}<h2>No reports yet</h2><p class="focus-description">Report a leak, low pressure or missed supply in your area.</p>{/if}</section>
</div>
<section class="community-summary" aria-label="Community issue summary"><div><h2>Community activity</h2><p>{areaName || 'All areas'} · All time</p></div><div class="summary-numbers"><div><strong>{dashboard.open}</strong><span>Open reports</span></div><div><strong>{dashboard.inProgress}</strong><span>In progress</span></div><div class="summary-resolved"><strong>{dashboard.resolved}</strong><span>Resolved</span></div></div></section>
<section class="panel"><div class="panel-heading"><div><h2>My recent updates</h2><p>Resident reports · Unverified</p></div><a class="row-action" href="#/resident/issues">View all<Icon name="chevron" size={16} /></a></div><IssueTable {issues} role={user.role} compact /></section>
<section class="panel mt-6"><div class="panel-heading"><div><h2>Issues by area</h2><p>Open and resolved resident reports</p></div></div><div class="panel-padding"><AreaChart areas={dashboard.areas} /></div></section>
