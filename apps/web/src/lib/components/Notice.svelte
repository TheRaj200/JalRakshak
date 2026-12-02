<script lang="ts">
  import Icon from './Icon.svelte';
  export let kind: 'error' | 'success' | 'info' = 'error';
  export let onclose: (() => void) | undefined = undefined;
  export let title = '';
</script>

<div class="feedback" class:feedback-error={kind === 'error'} class:feedback-success={kind === 'success'} class:feedback-info={kind === 'info'} role={kind === 'error' ? 'alert' : 'status'}>
  <span class="feedback-icon"><Icon name={kind === 'success' ? 'circleCheck' : 'info'} size={20} /></span>
  <div class="feedback-copy"><strong>{title || (kind === 'error' ? 'Something needs your attention' : kind === 'success' ? 'Changes saved' : 'Please note')}</strong><div><slot /></div></div>
  {#if onclose}<button type="button" class="icon-button feedback-close" aria-label="Dismiss notification" on:click={onclose}><Icon name="close" size={16} /></button>{/if}
</div>
