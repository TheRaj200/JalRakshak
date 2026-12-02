<script lang="ts">
  import { notify } from '../lib/notifications';
  import Notice from '../lib/components/Notice.svelte';
  import type { Area, Schedule, User } from '@jalrakshak/contracts';
  import { api } from '../lib/api/client';
  import { errorMessage, formatDate, formatTime, todayIST } from '../lib/format';
  import Modal from '../lib/components/Modal.svelte';
  import Icon from '../lib/components/Icon.svelte';
  import ScheduleForm from '../features/schedules/ScheduleForm.svelte';
  export let schedules: Schedule[]; export let areas: Area[]; export let user: User; export let onupdated: () => void;
  let editing = false; let existing: Schedule | null = null; let deleting: Schedule | null = null; let error = ''; let busy = false;
  async function remove() {
    if (!deleting) return;
    busy = true; error = '';
    try { await api.deleteSchedule(deleting.id); notify('Schedule deleted'); deleting = null; onupdated(); } catch (e) { error = errorMessage(e); } finally { busy = false; }
  }
</script>
<section class="panel"><div class="panel-heading"><div><h2>Published supply windows</h2><p>Dates and times in India Standard Time</p></div>{#if user.role !== 'resident'}<button class="button primary" on:click={() => { existing = null; editing = true; }}><Icon name="plus" size={16} />Publish schedule</button>{/if}</div>
<div class="table-scroll"><table><thead><tr><th>Area</th><th>Date</th><th>Supply window</th><th>Notice</th>{#if user.role !== 'resident'}<th>Actions</th>{/if}</tr></thead><tbody>{#each schedules as schedule}<tr><td><strong>{schedule.areaName}</strong></td><td class="nowrap">{schedule.date === todayIST() ? 'Today' : formatDate(schedule.date)}<span class="cell-subtext">{schedule.date}</span></td><td class="nowrap">{formatTime(schedule.startTime)} – {formatTime(schedule.endTime)}</td><td class="notice-cell">{schedule.note || '—'}</td>{#if user.role !== 'resident'}<td><div class="flex gap-4"><button class="text-button" on:click={() => { existing = schedule; editing = true; }}>Edit</button>{#if user.role === 'admin'}<button class="text-button" on:click={() => { error = ''; deleting = schedule; }}>Delete</button>{/if}</div></td>{/if}</tr>{:else}<tr><td colspan={user.role === 'resident' ? 4 : 5}><div class="empty-state"><strong>No upcoming supply windows</strong><p>{user.role === 'resident' ? 'Check back after an operator publishes a schedule.' : 'Publish a schedule for your community.'}</p></div></td></tr>{/each}</tbody></table></div></section>
{#if editing}<Modal title={existing ? 'Edit supply window' : 'Publish schedule'} onclose={() => editing = false}><ScheduleForm {areas} {existing} ondone={() => { editing = false; onupdated(); }} /></Modal>{/if}
{#if deleting}<Modal title="Delete supply window?" onclose={() => deleting = null}><p class="mb-5">Remove the {formatTime(deleting.startTime)} window for {deleting.areaName} on {formatDate(deleting.date)}?</p>{#if error}<Notice onclose={() => error = ''}>{error}</Notice>{/if}<div class="flex justify-end gap-3"><button class="button secondary" on:click={() => deleting = null}>Cancel</button><button class="button primary" disabled={busy} on:click={remove}>{busy ? 'Deleting…' : 'Delete schedule'}</button></div></Modal>{/if}
