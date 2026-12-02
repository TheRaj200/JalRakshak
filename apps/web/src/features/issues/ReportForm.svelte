<script lang="ts">
  import Icon from '../../lib/components/Icon.svelte';
  import { selectMenu } from '../../lib/actions/selectMenu';
  import Notice from '../../lib/components/Notice.svelte';
  import { createIssueSchema, type Area, type IssueType, typeLabels } from '@jalrakshak/contracts';
  import { api } from '../../lib/api/client';
  import { errorMessage } from '../../lib/format';
  export let areas: Area[];
  export let initialArea = '';
  export let ondone: (id: string, reference: string) => void;
  let areaId = initialArea || areas[0]?.id || '';
  let type: IssueType = 'leak'; let location = ''; let description = ''; let busy = false; let error = '';
  async function submit() {
    if (busy) return;
    const parsed = createIssueSchema.safeParse({ areaId, type, location, description });
    if (!parsed.success) { error = parsed.error.issues[0]!.message; return; }
    busy = true; error = '';
    try { const result = await api.createIssue(parsed.data); ondone(result.id, result.reference); }
    catch (e) { error = errorMessage(e); } finally { busy = false; }
  }
</script>
<form class="form-stack" on:submit|preventDefault={submit}>
  {#if error}<Notice onclose={() => error = ''}>{error}</Notice>{/if}
  <div class="form-grid"><label>Area<select use:selectMenu={areaId} bind:value={areaId} required>{#each areas as area}<option value={area.id}>{area.name}</option>{/each}</select></label><label>Issue type<select use:selectMenu={type} bind:value={type}>{#each Object.entries(typeLabels) as [value, label]}<option {value}>{label}</option>{/each}</select></label></div>
  <label>Location or landmark<input bind:value={location} placeholder="e.g. Near the park entrance, Lane 3" required minlength="3" maxlength="180" /></label>
  <label>What happened?<textarea bind:value={description} rows="4" placeholder="Share what you noticed and when it started." required minlength="10" maxlength="2000"></textarea></label>
  <div class="notice">This will be marked as an <strong>unverified resident report</strong>. Please avoid sharing phone numbers or private details.</div>
  <button class="button primary full" disabled={busy}><Icon name={busy ? 'loader' : 'send'} spin={busy} size={16} />{busy ? 'Submitting…' : 'Submit report'}</button>
</form>
