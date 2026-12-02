<script lang="ts">
  import type { PageInfo } from '@jalrakshak/contracts';
  import { selectMenu } from '../actions/selectMenu';
  export let pagination: PageInfo;
  export let loading = false;
  export let onchange: (page: number, pageSize: number) => void;
  let pageSize = pagination.pageSize;
  $: pageSize = pagination.pageSize;
  $: start = pagination.total ? (pagination.page - 1) * pagination.pageSize + 1 : 0;
  $: end = Math.min(pagination.page * pagination.pageSize, pagination.total);
</script>
<nav class="pagination" aria-label="Table pagination">
  <span class="pagination-count" role="status" aria-live="polite">{loading ? 'Updating results…' : `${start}–${end} of ${pagination.total}`}</span>
  <div class="pagination-controls">
    <label class="pagination-size">Rows<select aria-label="Rows per page" use:selectMenu={pageSize} bind:value={pageSize} disabled={loading} on:change={(event) => onchange(1, Number(event.currentTarget.value))}><option value={10}>10</option><option value={25}>25</option><option value={50}>50</option></select></label>
    <button class="button secondary small" disabled={loading || pagination.page <= 1} on:click={() => onchange(pagination.page - 1, pagination.pageSize)} aria-label="Previous page">Previous</button>
    <span class="pagination-page">Page {pagination.page}{#if !loading || pagination.total > 0} of {pagination.totalPages}{/if}</span>
    <button class="button secondary small" disabled={loading || pagination.page >= pagination.totalPages} on:click={() => onchange(pagination.page + 1, pagination.pageSize)} aria-label="Next page">Next</button>
  </div>
</nav>
