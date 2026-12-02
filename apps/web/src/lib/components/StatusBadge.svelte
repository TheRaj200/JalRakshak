<script lang="ts">
  import { statusLabels, type IssueStatus } from '@jalrakshak/contracts';
  import Icon from './Icon.svelte';
  import { statusIcons } from '../status';
  export let status: IssueStatus;
</script>
{#key status}<span class="status-badge issue-status {status}" data-status={status}><Icon name={statusIcons[status]} size={14} />{statusLabels[status]}</span>{/key}
