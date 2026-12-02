<script lang="ts">
  import type { AreaStats } from '@jalrakshak/contracts';
  export let areas: AreaStats[];
  $: maximum = Math.max(1, ...areas.map(a => Math.max(a.open, a.resolved)));
</script>
<div class="chart-legend"><span><i class="legend-open"></i>Open</span><span><i class="legend-resolved"></i>Resolved</span></div>
<div class="area-chart">{#each areas as area}<div class="area-chart-row"><div class="chart-area-name">{area.areaName}</div><div class="chart-bar-row"><span class="chart-bar-label">Open</span><div class="bar-track"><div class="bar-fill" style:width={`${area.open / maximum * 100}%`}></div></div><strong>{area.open}</strong></div><div class="chart-bar-row"><span class="chart-bar-label">Resolved</span><div class="bar-track"><div class="bar-fill resolved" style:width={`${area.resolved / maximum * 100}%`}></div></div><strong>{area.resolved}</strong></div></div>{:else}<p class="empty-state">No areas to display.</p>{/each}</div>
