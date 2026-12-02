<script lang="ts">
  import { selectMenu } from '../../lib/actions/selectMenu';
  import { statusLabels, issueStatuses, typeLabels, type Issue, type Role } from '@jalrakshak/contracts';
  import { formatDate } from '../../lib/format';
  import StatusBadge from '../../lib/components/StatusBadge.svelte';
  export let issues: Issue[];
  export let role: Role;
  export let compact = false;
  let search = ''; let status = '';
  $: filtered = issues.filter(i => (!status || i.status === status) && `${i.reference} ${i.location} ${i.areaName} ${typeLabels[i.type]}`.toLowerCase().includes(search.toLowerCase()));
</script>
{#if !compact}<div class="table-toolbar"><label class="search-field"><span class="sr-only">Search issues</span><input type="search" bind:value={search} placeholder="Search by reference, area or location" /></label><label><span class="sr-only">Issue status</span><select use:selectMenu={status} bind:value={status}><option value="">All statuses</option>{#each issueStatuses as value}<option {value}>{statusLabels[value]}</option>{/each}</select></label></div>{/if}
<div class="table-scroll"><table><thead><tr><th>Issue</th><th>Area</th><th>Status</th><th>Reported</th><th><span class="sr-only">View issue</span></th></tr></thead><tbody>{#each (compact ? filtered.slice(0, 4) : filtered) as issue}<tr><td><a class="table-main-link" href={`#/${role}/issues/${issue.id}`}>{typeLabels[issue.type]}</a><span class="cell-subtext">{issue.reference}</span></td><td>{issue.areaName}<span class="cell-subtext truncate-cell">{issue.location}</span></td><td><StatusBadge status={issue.status} /></td><td class="nowrap">{formatDate(issue.createdAt)}</td><td><a class="text-button" href={`#/${role}/issues/${issue.id}`} aria-label={`View issue ${issue.reference}`}>View</a></td></tr>{:else}<tr><td colspan="5"><div class="empty-state"><strong>{search || status ? 'No matching issues' : 'No issues yet'}</strong><p>{search || status ? 'Try another search or status.' : role === 'resident' ? 'Your reports will appear here.' : 'New reports will appear in this queue.'}</p></div></td></tr>{/each}</tbody></table></div>
{#if !compact}<div class="table-footer">{filtered.length} {filtered.length === 1 ? 'issue' : 'issues'} · Latest 100 reports</div>{/if}
