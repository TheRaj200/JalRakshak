<script lang="ts">
  import { formatDate, formatClock } from '../format';
  export let value: string;
</script>
<time class="timestamp" datetime={value}><span>{formatDate(value)}</span><span class="cell-subtext">{formatClock(value)} IST</span></time>
