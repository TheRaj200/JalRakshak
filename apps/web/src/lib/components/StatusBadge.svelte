<script lang="ts">
  import { statusLabels, type IssueStatus } from '@jalrakshak/contracts';
  export let status: IssueStatus;
</script>
<span class="status-badge {status}">{statusLabels[status]}</span>
