<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from './Icon.svelte';
  export let title: string;
  export let subtitle = '';
  export let onclose: () => void;
  export let wide = false;
  let dialog: HTMLDialogElement;
  onMount(() => { dialog.showModal(); return () => dialog.close(); });
</script>
<dialog bind:this={dialog} class:wide on:cancel={(event) => { event.preventDefault(); onclose(); }}>
  <div class="modal-header"><div><h2>{title}</h2>{#if subtitle}<p>{subtitle}</p>{/if}</div><button class="icon-button" aria-label="Close dialog" on:click={onclose}><Icon name="close" /></button></div>
  <div class="modal-body"><slot /></div>
</dialog>
