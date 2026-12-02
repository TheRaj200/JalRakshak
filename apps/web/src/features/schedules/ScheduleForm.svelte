<script lang="ts">
  import Icon from '../../lib/components/Icon.svelte';
  import { notify } from '../../lib/notifications';
  import { selectMenu } from '../../lib/actions/selectMenu';
  import Notice from '../../lib/components/Notice.svelte';
  import { createScheduleSchema, type Area, type Schedule } from '@jalrakshak/contracts';
  import { api } from '../../lib/api/client';
  import { errorMessage, todayIST } from '../../lib/format';
  export let areas: Area[];
  export let ondone: () => void;
  export let oncancel: () => void = () => {};
  export let busy = false;
  export let existing: Schedule | null = null;
  let areaId = existing?.areaId ?? areas[0]?.id ?? ''; let date = existing?.date ?? todayIST(); let startTime = existing?.startTime ?? '06:00'; let endTime = existing?.endTime ?? '08:00'; let note = existing?.note ?? ''; let error = '';
  async function submit() {
    if (busy) return;
    const parsed = createScheduleSchema.safeParse({ areaId, date, startTime, endTime, note });
    if (!parsed.success) { error = parsed.error.issues[0]!.message; return; }
    busy = true; error = '';
    try { if (existing) await api.updateSchedule(existing.id, parsed.data); else await api.publishSchedule(parsed.data); notify(existing ? 'Schedule updated' : 'Schedule published', 'Residents can view the supply window.'); ondone(); } catch (e) { error = errorMessage(e); } finally { busy = false; }
  }
</script>
<form class="form-stack" on:submit|preventDefault={submit}>
  {#if error}<Notice onclose={() => error = ''}>{error}</Notice>{/if}
  <label>Area<select use:selectMenu={areaId} bind:value={areaId} required>{#each areas as area}<option value={area.id}>{area.name}</option>{/each}</select></label>
  <label>Date<input type="date" bind:value={date} min={todayIST()} required /></label>
  <div class="form-grid"><label>Start time (IST)<input type="time" bind:value={startTime} required /></label><label>End time (IST)<input type="time" bind:value={endTime} required /></label></div>
  <label>Supply notice<textarea rows="3" bind:value={note} maxlength="500" placeholder="Optional notice for residents"></textarea></label>
  <p class="helper">Times are in India Standard Time. Publishing the same area, date and start time updates that supply window.</p>
  <div class="dialog-actions"><button type="button" class="button secondary" disabled={busy} on:click={oncancel}>Cancel</button><button class="button primary" disabled={busy || !areaId}><Icon name={busy ? 'loader' : 'save'} spin={busy} size={16} />{busy ? 'Saving…' : existing ? 'Save changes' : 'Publish schedule'}</button></div>
</form>
