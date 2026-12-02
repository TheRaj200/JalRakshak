<script lang="ts">
  import { selectMenu } from '../../lib/actions/selectMenu';
  import { statusLabels, issueStatuses, typeLabels, type Issue, type Role } from '@jalrakshak/contracts';
  import Timestamp from '../../lib/components/Timestamp.svelte';
  import Icon from '../../lib/components/Icon.svelte';
  import StatusBadge from '../../lib/components/StatusBadge.svelte';
  import { onDestroy } from 'svelte';
  import { api } from '../../lib/api/client';
  import { pagedList } from '../../lib/pagedList';
  import Pagination from '../../lib/components/Pagination.svelte';
  import Skeleton from '../../lib/components/Skeleton.svelte';
  import Notice from '../../lib/components/Notice.svelte';
  export let issues: Issue[] = [];
  export let areaId = '';
  export let refreshKey = 0;
  export let role: Role;
  export let compact = false;
  let search = ''; let status = '';
  const list = pagedList<Issue>(async (query, filters) => { const result = await api.issues(filters.areaId || undefined, filters.status || undefined, query); return { items: result.issues, pagination: result.pagination }; });
  $: if (!compact) list.configure({ search, status, areaId }, refreshKey);
  $: filtered = compact ? issues.slice(0, 4) : $list.items;
  onDestroy(list.dispose);
</script>
{#if !compact}<div class="table-toolbar"><label class="search-field"><span class="sr-only">Search issues</span><input type="search" bind:value={search} placeholder="Search by reference, area or location" /></label><label><span class="sr-only">Issue status</span><select use:selectMenu={status} bind:value={status}><option value="">All statuses</option>{#each issueStatuses as value}<option {value}>{statusLabels[value]}</option>{/each}</select></label></div>{/if}
{#if !compact && $list.error}<Notice>{$list.error}<button class="text-button" on:click={list.reload}>Retry</button></Notice>{/if}
{#if !compact && !$list.ready}<Skeleton variant="table" />{:else}<div class="table-scroll" aria-busy={!compact && $list.loading}><table><thead><tr><th>Issue</th><th>Area</th><th>Status</th><th>Reported</th><th><span class="sr-only">View issue</span></th></tr></thead><tbody>{#each (compact ? filtered.slice(0, 4) : filtered) as issue}<tr><td><a class="table-main-link" href={`#/${role}/issues/${issue.id}`}>{typeLabels[issue.type]}</a><span class="cell-subtext">{issue.reference}</span></td><td>{issue.areaName}<span class="cell-subtext truncate-cell">{issue.location}</span></td><td><StatusBadge status={issue.status} /></td><td class="nowrap"><Timestamp value={issue.createdAt} /></td><td><a class="row-action" href={`#/${role}/issues/${issue.id}`} aria-label={`View issue ${issue.reference}`}><Icon name="eye" size={16} />View</a></td></tr>{:else}<tr><td colspan="5"><div class="empty-state"><strong>{search || status ? 'No matching issues' : 'No issues yet'}</strong><p>{search || status ? 'Try another search or status.' : role === 'resident' ? 'Your reports will appear here.' : 'New reports will appear in this queue.'}</p></div></td></tr>{/each}</tbody></table></div>{/if}
{#if !compact}<Pagination pagination={$list.pagination} loading={$list.loading} onchange={list.go} />{/if}
