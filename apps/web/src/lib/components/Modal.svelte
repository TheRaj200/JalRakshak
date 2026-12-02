<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from './Icon.svelte';
  export let title: string;
  export let subtitle = '';
  export let onclose: () => void;
  export let wide = false;
  export let busy = false;
  const titleId = 'dialog-' + crypto.randomUUID();
  function close() { if (!busy) onclose(); }
  let dialog: HTMLDialogElement;
  onMount(() => { dialog.showModal(); return () => dialog.close(); });
</script>
<dialog bind:this={dialog} class:wide aria-labelledby={titleId} aria-busy={busy} on:cancel={(event) => { event.preventDefault(); close(); }}>
  <div class="modal-header"><div><h2 id={titleId}>{title}</h2>{#if subtitle}<p>{subtitle}</p>{/if}</div><button class="icon-button" aria-label="Close dialog" disabled={busy} on:click={close}><Icon name="close" /></button></div>
  <div class="modal-body"><slot /></div>
</dialog>
