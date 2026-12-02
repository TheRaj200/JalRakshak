<script lang="ts">
  import Notice from './Notice.svelte';
  import { notifications, dismissNotification } from '../notifications';
</script>

<section class="notification-stack" aria-label="Notifications">
  {#each $notifications as item (item.id)}
    <Notice kind="success" title={item.title} onclose={() => dismissNotification(item.id)}>{item.message}</Notice>
  {/each}
</section>
