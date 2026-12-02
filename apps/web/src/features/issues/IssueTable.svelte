<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { selectMenu } from '../../lib/actions/selectMenu';
  import { statusLabels, issueStatuses, typeLabels, type Issue, type Role, type IssueListQuery } from '@jalrakshak/contracts';
  import { api } from '../../lib/api/client';
  import { pagedList } from '../../lib/pagedList';
  import { readListState } from '../../lib/viewState';
  import { nextAction, reportAge } from '../../lib/issuePresentation';
  import Timestamp from '../../lib/components/Timestamp.svelte';
  import Icon from '../../lib/components/Icon.svelte';
  import StatusBadge from '../../lib/components/StatusBadge.svelte';
  import Pagination from '../../lib/components/Pagination.svelte';
  import Skeleton from '../../lib/components/Skeleton.svelte';
  import Notice from '../../lib/components/Notice.svelte';
  export let issues: Issue[] = [];
  export let areaId = '';
  export let refreshKey = 0;
  export let role: Role;
  export let compact = false;
  const stateKey = 'issues:' + role;
  const saved = readListState(stateKey).filters;
  let search = saved.search || '';
  let status = issueStatuses.includes(saved.status as Issue['status']) ? saved.status : '';
  let sort: IssueListQuery['sort'] = ['newest', 'oldest', 'updated'].includes(saved.sort) ? saved.sort as IssueListQuery['sort'] : role === 'operator' ? 'oldest' : 'newest';
  let queue: IssueListQuery['queue'] = ['all', 'open', 'unassigned'].includes(saved.queue) ? saved.queue as IssueListQuery['queue'] : role === 'operator' ? 'open' : 'all';
  let now = Date.now();
  const list = pagedList<Issue>(async (query, filters) => {
    const result = await api.issues(filters.areaId || undefined, filters.status || undefined, { ...query, queue: filters.queue as IssueListQuery['queue'], sort: filters.sort as IssueListQuery['sort'] });
    return { items: result.issues, pagination: result.pagination };
  }, stateKey);
  $: if (!compact) list.configure({ search, status, areaId, queue, sort }, refreshKey);
  $: filtered = compact ? issues.slice(0, 4) : $list.items;
  $: activeQuick = status === 'in_progress' || status === 'resolved' ? status : !status ? queue : '';
  function quick(value: string) { status = value === 'in_progress' || value === 'resolved' ? value : ''; queue = status ? 'all' : value as IssueListQuery['queue']; }
  function clearFilters() { search = ''; status = ''; queue = role === 'operator' ? 'open' : 'all'; sort = role === 'operator' ? 'oldest' : 'newest'; }
  onMount(() => { if (compact || role !== 'operator') return; const timer = setInterval(() => now = Date.now(), 60000); return () => clearInterval(timer); });
  onDestroy(list.dispose);
</script>
{#if !compact}
  {#if role === 'operator'}<div class="queue-heading"><div><h2>Reports to work on</h2><p>Review the oldest reports and follow the next repair step.</p></div><span class="subtle-label">Assigned areas only</span></div>
  <div class="queue-filters" role="group" aria-label="Quick queue filters">{#each [{ id: 'open', label: 'Open' }, { id: 'unassigned', label: 'Unassigned' }, { id: 'in_progress', label: 'In progress' }, { id: 'resolved', label: 'Resolved' }, { id: 'all', label: 'All reports' }] as filter}<button type="button" class:active={activeQuick === filter.id} aria-pressed={activeQuick === filter.id} on:click={() => quick(filter.id)}>{filter.label}</button>{/each}</div>{/if}
  <div class="table-toolbar issue-toolbar">
    <label class="search-field"><span class="sr-only">Search issues</span><input type="search" bind:value={search} placeholder="Search reference, area or location" maxlength="180" /></label>
    <label><span class="sr-only">Issue status</span><select use:selectMenu={status} bind:value={status} on:change={() => queue = 'all'}><option value="">All statuses</option>{#each issueStatuses as value}<option {value}>{statusLabels[value]}</option>{/each}</select></label>
    <label><span class="sr-only">Sort issues</span><select use:selectMenu={sort} bind:value={sort}><option value="oldest">Oldest first</option><option value="newest">Newest first</option><option value="updated">Recently updated</option></select></label>
    <button type="button" class="row-action" on:click={clearFilters} aria-label="Reset list search, status and sorting"><Icon name="close" size={14} />Reset</button>
  </div>
{/if}
{#if !compact && $list.error}<Notice>{$list.error}<button class="text-button" on:click={list.reload}>Retry</button></Notice>{/if}
{#if !compact && !$list.ready}<Skeleton variant="table" />{:else}
<div class="table-scroll" aria-busy={!compact && $list.loading}><table><thead><tr><th>Issue</th><th>Area</th><th>Status</th><th>Reported</th><th>{role === 'operator' && !compact ? 'Next action' : ''}<span class="sr-only">View issue</span></th></tr></thead><tbody>
{#each filtered as issue (issue.id)}<tr>
  <td><a class="table-main-link" href={`#/${role}/issues/${issue.id}`}>{typeLabels[issue.type]}</a><span class="cell-subtext">{issue.reference}</span></td>
  <td>{issue.areaName}<span class="cell-subtext truncate-cell">{issue.location}</span></td>
  <td><StatusBadge status={issue.status} />{#if role === 'operator' && !compact}<span class="cell-subtext">{issue.assigneeName || (issue.status === 'resolved' ? '—' : 'Unassigned')}</span>{/if}</td>
  <td class="nowrap"><Timestamp value={issue.createdAt} />{#if role === 'operator' && !compact}<span class="report-age">{reportAge(issue.createdAt, now)}</span>{/if}</td>
  <td><a class="row-action" href={`#/${role}/issues/${issue.id}`} aria-label={`${role === 'operator' && !compact ? nextAction[issue.status] : 'View'} — ${issue.reference}`}><Icon name={role === 'operator' && !compact ? 'chevron' : 'eye'} size={16} />{role === 'operator' && !compact ? nextAction[issue.status] : 'View'}</a></td>
</tr>{:else}<tr><td colspan="5"><div class="empty-state"><strong>{search || status || queue !== 'all' ? 'No matching reports' : 'No reports yet'}</strong><p>{role === 'operator' ? 'Try another queue filter or area.' : search || status ? 'Try another search or status.' : 'Your reports will appear here.'}</p>{#if role === 'resident' && !compact && !search && !status}<a class="row-action" href="#/resident/report"><Icon name="plus" size={16} />Report an issue</a>{/if}</div></td></tr>{/each}
</tbody></table></div>{/if}
{#if !compact}<Pagination pagination={$list.pagination} loading={$list.loading} onchange={list.go} />{/if}
