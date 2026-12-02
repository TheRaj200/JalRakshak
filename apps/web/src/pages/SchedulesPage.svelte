<script lang="ts">
  import { onDestroy } from 'svelte';
  import { pagedList } from '../lib/pagedList';
  import Pagination from '../lib/components/Pagination.svelte';
  import Skeleton from '../lib/components/Skeleton.svelte';
  import { notify } from '../lib/notifications';
  import Notice from '../lib/components/Notice.svelte';
  import type { Area, Schedule, User } from '@jalrakshak/contracts';
  import { api } from '../lib/api/client';
  import { errorMessage, formatDate, formatTime, todayIST } from '../lib/format';
  import Modal from '../lib/components/Modal.svelte';
  import Icon from '../lib/components/Icon.svelte';
  import ScheduleForm from '../features/schedules/ScheduleForm.svelte';
  export let areaId = ''; export let refreshKey = 0; export let areas: Area[]; export let user: User; export let onupdated: () => void;
  let editing = false; let existing: Schedule | null = null; let deleting: Schedule | null = null; let error = ''; let busy = false; let saving = false;
  const list = pagedList<Schedule>(async (query, filters) => { const result = await api.schedules(filters.areaId || undefined, query, user.role === 'operator' ? user.areaIds : undefined); return { items: result.schedules, pagination: result.pagination }; }, 'schedules');
  $: list.configure({ areaId }, refreshKey);
  $: schedules = $list.items;
  onDestroy(list.dispose);
  function updated() { void list.reload(); onupdated(); }
  async function remove() {
    if (!deleting || busy) return;
    busy = true; error = '';
    try { await api.deleteSchedule(deleting.id); notify('Schedule deleted'); deleting = null; updated(); } catch (e) { error = errorMessage(e); } finally { busy = false; }
  }
</script>
{#if $list.error}<Notice>{$list.error}<button class="text-button" on:click={list.reload}>Retry</button></Notice>{/if}
<section class="panel"><div class="panel-heading"><div><h2>Published supply windows</h2><p>Dates and times in India Standard Time</p></div>{#if user.role !== 'resident'}<button class="button primary" on:click={() => { existing = null; editing = true; }}><Icon name="plus" size={16} />Publish schedule</button>{/if}</div>
{#if !$list.ready}<Skeleton variant="table" />{:else}<div class="table-scroll" aria-busy={$list.loading}><table><thead><tr><th>Area</th><th>Date</th><th>Supply window</th><th>Notice</th>{#if user.role !== 'resident'}<th>Actions</th>{/if}</tr></thead><tbody>{#each schedules as schedule}<tr><td><strong>{schedule.areaName}</strong></td><td class="nowrap">{schedule.date === todayIST() ? 'Today' : formatDate(schedule.date)}<span class="cell-subtext">{schedule.date}</span></td><td class="nowrap">{formatTime(schedule.startTime)} – {formatTime(schedule.endTime)}</td><td class="notice-cell">{schedule.note || '—'}</td>{#if user.role !== 'resident'}<td><div class="row-actions"><button class="row-action" aria-label={`Edit ${schedule.areaName} supply window`} on:click={() => { existing = schedule; editing = true; }}><Icon name="edit" size={16} />Edit</button>{#if user.role === 'admin'}<button class="row-action danger" aria-label={`Delete ${schedule.areaName} supply window`} on:click={() => { error = ''; deleting = schedule; }}><Icon name="trash" size={16} />Delete</button>{/if}</div></td>{/if}</tr>{:else}<tr><td colspan={user.role === 'resident' ? 4 : 5}><div class="empty-state"><strong>No upcoming supply windows</strong><p>{user.role === 'resident' ? 'Check back after an operator publishes a schedule.' : 'Publish a schedule for your community.'}</p></div></td></tr>{/each}</tbody></table></div>{/if}<Pagination pagination={$list.pagination} loading={$list.loading} onchange={list.go} /></section>
{#if editing}<Modal busy={saving} title={existing ? 'Edit supply window' : 'Publish schedule'} subtitle="Set a clear supply window for residents." onclose={() => editing = false}><ScheduleForm {areas} {existing} bind:busy={saving} oncancel={() => editing = false} ondone={() => { editing = false; updated(); }} /></Modal>{/if}
{#if deleting}<Modal {busy} title="Delete supply window?" onclose={() => deleting = null}><p class="mb-5">Remove the {formatTime(deleting.startTime)} window for {deleting.areaName} on {formatDate(deleting.date)}?</p>{#if error}<Notice onclose={() => error = ''}>{error}</Notice>{/if}<div class="dialog-actions"><button class="button secondary" disabled={busy} on:click={() => deleting = null}>Cancel</button><button class="button danger-solid" disabled={busy} on:click={remove}><Icon name={busy ? 'loader' : 'trash'} spin={busy} size={16} />{busy ? 'Deleting…' : 'Delete schedule'}</button></div></Modal>{/if}
