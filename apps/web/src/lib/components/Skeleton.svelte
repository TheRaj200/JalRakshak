<script lang="ts">
  export let variant: 'overview' | 'table' | 'form' | 'detail' | 'auth' = 'table';
  export let label = 'Loading content';
</script>

<div class="skeleton-view" role="status" aria-label={label} aria-busy="true">
  <span class="sr-only">{label}</span>
  <div aria-hidden="true">
    {#if variant === 'overview'}
      <div class="metrics-grid">
        {#each Array(4) as _}<div class="metric-card skeleton-metric"><div class="skeleton sk-label"></div><div class="skeleton sk-number"></div><div class="skeleton sk-caption"></div></div>{/each}
      </div>
      <div class="overview-columns">
        {#each Array(2) as _}<div class="panel skeleton-section"><div class="skeleton sk-title"></div>{#each [78, 54, 90] as width}<div class="sk-chart-row"><div class="skeleton sk-label"></div><div class="skeleton sk-bar" style:width={`${width}%`}></div></div>{/each}</div>{/each}
      </div>
      <div class="panel mt-6 skeleton-table">{#each Array(3) as _}<div class="sk-table-row"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div>{/each}</div>
    {:else if variant === 'table'}
      <div class="panel skeleton-table"><div class="sk-table-toolbar"><div class="skeleton sk-input"></div><div class="skeleton sk-button"></div></div>{#each Array(5) as _}<div class="sk-table-row"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div>{/each}</div>
    {:else if variant === 'detail'}
      <div class="sk-detail"><div class="skeleton sk-label"></div><div class="skeleton sk-title"></div><div class="skeleton sk-paragraph"></div><div class="skeleton sk-paragraph short"></div>{#each Array(3) as _}<div class="sk-timeline"><div class="skeleton sk-label"></div><div class="skeleton sk-paragraph"></div></div>{/each}</div>
    {:else}
      <div class="sk-form" class:sk-auth={variant === 'auth'}><div class="skeleton sk-title"></div>{#each Array(variant === 'auth' ? 2 : 4) as _}<div class="sk-field"><div class="skeleton sk-label"></div><div class="skeleton sk-input"></div></div>{/each}<div class="skeleton sk-submit"></div></div>
    {/if}
  </div>
</div>
