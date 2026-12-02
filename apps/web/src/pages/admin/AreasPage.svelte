<script lang="ts">
  import Pagination from '../../lib/components/Pagination.svelte';
  import { notify } from '../../lib/notifications';
  import Notice from '../../lib/components/Notice.svelte';
  import { saveAreaSchema, type Area } from '@jalrakshak/contracts';
  import { api } from '../../lib/api/client';
  import { errorMessage } from '../../lib/format';
  import Modal from '../../lib/components/Modal.svelte';
  import Icon from '../../lib/components/Icon.svelte';
  export let areas: Area[]; export let onupdated: () => void;
  let editing = false; let id: string | undefined; let name = ''; let ward = ''; let error = ''; let busy = false;
  let page = 1; let pageSize = 10; let search = '';
  $: filtered = areas.filter(area => (area.name + ' ' + area.ward).toLowerCase().includes(search.toLowerCase()));
  $: totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  $: if (page > totalPages) page = totalPages;
  $: pagination = { page, pageSize, total: filtered.length, totalPages };
  function open(area?: Area) { id = area?.id; name = area?.name ?? ''; ward = area?.ward ?? ''; error = ''; editing = true; }
  async function submit() {
    if (busy) return;
    const parsed = saveAreaSchema.safeParse({ name, ward });
    if (!parsed.success) { error = parsed.error.issues[0]!.message; return; }
    busy = true; error = '';
    try { await api.saveArea(parsed.data, id); editing = false; notify(id ? 'Area updated' : 'Area created', name); onupdated(); } catch (e) { error = errorMessage(e); } finally { busy = false; }
  }
</script>
<section class="panel"><div class="panel-heading"><div><h2>Service areas</h2><p>{areas.length} areas</p></div><button class="button primary" on:click={() => open()}><Icon name="plus" size={16} />Create area</button></div><div class="table-toolbar"><label class="search-field"><span class="sr-only">Search areas</span><input type="search" maxlength="180" bind:value={search} on:input={() => page = 1} placeholder="Search area or ward" /></label></div><div class="table-scroll"><table><thead><tr><th>Area name</th><th>Ward</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>{#each filtered.slice((page - 1) * pageSize, page * pageSize) as area}<tr><td><strong>{area.name}</strong></td><td>{area.ward}</td><td><button class="row-action" aria-label={`Edit ${area.name}`} on:click={() => open(area)}><Icon name="edit" size={16} />Edit</button></td></tr>{:else}<tr><td colspan="3" class="empty-state">{search ? 'No matching areas.' : 'No service areas. Create the first area to get started.'}</td></tr>{/each}</tbody></table></div><Pagination {pagination} onchange={(next, size) => { page = size !== pageSize ? 1 : next; pageSize = size; }} /></section>
{#if editing}<Modal {busy} title={id ? 'Edit area' : 'Create area'} subtitle={id ? 'Update the service area details.' : 'Add an area served by your community.'} onclose={() => editing = false}><form class="form-stack" on:submit|preventDefault={submit}>{#if error}<Notice onclose={() => error = ''}>{error}</Notice>{/if}<label>Area name<input bind:value={name} required minlength="2" maxlength="100" /></label><label>Ward<input bind:value={ward} required maxlength="60" placeholder="e.g. Ward 04" /></label><div class="dialog-actions"><button type="button" class="button secondary" disabled={busy} on:click={() => editing = false}>Cancel</button><button class="button primary" disabled={busy}><Icon name={busy ? 'loader' : 'save'} spin={busy} size={16} />{busy ? 'Saving…' : 'Save area'}</button></div></form></Modal>{/if}
