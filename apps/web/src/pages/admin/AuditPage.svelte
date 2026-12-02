<script lang="ts">
  import Notice from '../../lib/components/Notice.svelte';
  import Skeleton from '../../lib/components/Skeleton.svelte';
  import { onDestroy } from 'svelte';
  import { pagedList } from '../../lib/pagedList';
  import Pagination from '../../lib/components/Pagination.svelte';
  import type { AuditEntry } from '@jalrakshak/contracts';
  import { api } from '../../lib/api/client';
  import Timestamp from '../../lib/components/Timestamp.svelte';
  import Icon from '../../lib/components/Icon.svelte';
  export let refreshKey = 0;
  let search = ''; let role = '';
  const list = pagedList<AuditEntry>(async (query, filters) => { const result = await api.audit(query); return { items: result.entries, pagination: result.pagination }; });
  $: list.configure({ search }, refreshKey);
  $: filtered = $list.items;
  onDestroy(list.dispose);
</script>
{#if $list.error}<Notice>{$list.error}<button class="text-button" on:click={list.reload}>Retry</button></Notice>{/if}
<section class="panel"><div class="panel-heading"><div><h2>Activity history</h2><p>{$list.pagination.total} changes · IST</p></div><button class="button secondary small" disabled={$list.loading} on:click={list.reload}><Icon name="refresh" spin={$list.loading} size={16} />Refresh</button></div><div class="table-toolbar"><label class="search-field"><span class="sr-only">Search audit log</span><input type="search" bind:value={search} placeholder="Filter by action, user or detail" /></label></div>{#if !$list.ready}<Skeleton variant="table" />{:else}<div class="table-scroll" aria-busy={$list.loading}><table><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Detail</th></tr></thead><tbody>{#each filtered as entry}<tr><td class="nowrap"><Timestamp value={entry.createdAt} /></td><td>{entry.actorName}</td><td><span class="mono text-sm">{entry.action}</span></td><td class="notice-cell">{entry.detail}</td></tr>{:else}<tr><td colspan="4" class="empty-state">No matching activity.</td></tr>{/each}</tbody></table></div>{/if}<Pagination pagination={$list.pagination} loading={$list.loading} onchange={list.go} /></section>
