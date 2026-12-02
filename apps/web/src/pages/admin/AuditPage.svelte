<script lang="ts">
  import Notice from '../../lib/components/Notice.svelte';
  import Skeleton from '../../lib/components/Skeleton.svelte';
  import { onMount } from 'svelte';
  import type { AuditEntry } from '@jalrakshak/contracts';
  import { api } from '../../lib/api/client';
  import { errorMessage, formatDateTime } from '../../lib/format';
  let entries: AuditEntry[] = []; let loading = true; let error = ''; let search = '';
  async function load() { loading = true; error = ''; try { entries = (await api.audit()).entries; } catch (e) { error = errorMessage(e); } finally { loading = false; } }
  $: filtered = entries.filter(e => `${e.action} ${e.actorName} ${e.detail}`.toLowerCase().includes(search.toLowerCase()));
  onMount(load);
</script>
{#if error}<Notice onclose={() => error = ''}>{error}</Notice>{/if}{#if loading}<Skeleton variant="table" />{:else}<section class="panel"><div class="panel-heading"><div><h2>Activity history</h2><p>Latest 200 changes · IST</p></div><button class="button secondary small" disabled={loading} on:click={load}>Refresh</button></div><div class="table-toolbar"><label class="search-field"><span class="sr-only">Search audit log</span><input type="search" bind:value={search} placeholder="Filter by action, user or detail" /></label></div><div class="table-scroll"><table><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Detail</th></tr></thead><tbody>{#each filtered as entry}<tr><td class="nowrap">{formatDateTime(entry.createdAt)}</td><td>{entry.actorName}</td><td><span class="mono text-sm">{entry.action}</span></td><td class="notice-cell">{entry.detail}</td></tr>{:else}<tr><td colspan="4" class="empty-state">{loading ? 'Loading activity…' : 'No matching activity.'}</td></tr>{/each}</tbody></table></div></section>{/if}
