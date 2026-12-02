<script lang="ts">
  import { notify } from '../../lib/notifications';
  import Notice from '../../lib/components/Notice.svelte';
  import { saveAreaSchema, type Area } from '@jalrakshak/contracts';
  import { api } from '../../lib/api/client';
  import { errorMessage } from '../../lib/format';
  import Modal from '../../lib/components/Modal.svelte';
  import Icon from '../../lib/components/Icon.svelte';
  export let areas: Area[]; export let onupdated: () => void;
  let editing = false; let id: string | undefined; let name = ''; let ward = ''; let error = ''; let busy = false;
  function open(area?: Area) { id = area?.id; name = area?.name ?? ''; ward = area?.ward ?? ''; error = ''; editing = true; }
  async function submit() {
    const parsed = saveAreaSchema.safeParse({ name, ward });
    if (!parsed.success) { error = parsed.error.issues[0]!.message; return; }
    busy = true; error = '';
    try { await api.saveArea(parsed.data, id); editing = false; notify(id ? 'Area updated' : 'Area created', name); onupdated(); } catch (e) { error = errorMessage(e); } finally { busy = false; }
  }
</script>
<section class="panel"><div class="panel-heading"><div><h2>Service areas</h2><p>{areas.length} areas</p></div><button class="button primary" on:click={() => open()}><Icon name="plus" size={16} />Create area</button></div><div class="table-scroll"><table><thead><tr><th>Area name</th><th>Ward</th><th></th></tr></thead><tbody>{#each areas as area}<tr><td><strong>{area.name}</strong></td><td>{area.ward}</td><td><button class="text-button" on:click={() => open(area)}>Edit</button></td></tr>{:else}<tr><td colspan="3" class="empty-state">No service areas. Create the first area to get started.</td></tr>{/each}</tbody></table></div></section>
{#if editing}<Modal title={id ? 'Edit area' : 'Create area'} onclose={() => editing = false}><form class="form-stack" on:submit|preventDefault={submit}>{#if error}<Notice onclose={() => error = ''}>{error}</Notice>{/if}<label>Area name<input bind:value={name} required minlength="2" maxlength="100" /></label><label>Ward<input bind:value={ward} required maxlength="60" placeholder="e.g. Ward 04" /></label><button class="button primary" disabled={busy}>{busy ? 'Saving…' : 'Save area'}</button></form></Modal>{/if}
