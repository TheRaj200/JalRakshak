<script lang="ts">
  import { notify } from '../../lib/notifications';
  import { selectMenu } from '../../lib/actions/selectMenu';
  import Notice from '../../lib/components/Notice.svelte';
  import Skeleton from '../../lib/components/Skeleton.svelte';
  import { onMount } from 'svelte';
  import { statusLabels, typeLabels, type IssueDetail, type IssueStatus, type User } from '@jalrakshak/contracts';
  import { api } from '../../lib/api/client';
  import { errorMessage, formatDateTime } from '../../lib/format';
  import StatusBadge from '../../lib/components/StatusBadge.svelte';
  import { statusIcons } from '../../lib/status';
  import Icon from '../../lib/components/Icon.svelte';
  export let id: string;
  export let user: User;
  export let onupdated: () => void;
  let detail: IssueDetail | null = null; let loading = true; let error = ''; let busy = false;
  let note = ''; let assigneeId = ''; let operators: { id: string; name: string }[] = [];
  const next: Partial<Record<IssueStatus, IssueStatus>> = { reported: 'acknowledged', acknowledged: 'assigned', assigned: 'in_progress', in_progress: 'resolved' };
  $: nextStep = detail ? next[detail.issue.status] : undefined;
  async function load() {
    error = '';
    try {
      detail = await api.detail(id);
      if (user.role !== 'resident') operators = (await api.operators(detail.issue.areaId)).operators;
    } catch (e) { error = errorMessage(e); } finally { loading = false; }
  }
  async function update() {
    if (!nextStep || busy) return;
    busy = true; error = '';
    try { await api.updateIssue(id, { status: nextStep, note, ...(nextStep === 'assigned' ? { assigneeId } : {}) }); notify('Issue updated', `Status changed to ${statusLabels[nextStep].toLowerCase()}.`); note = ''; await load(); onupdated(); }
    catch (e) { error = errorMessage(e); } finally { busy = false; }
  }
  onMount(load);
</script>
{#if error}<Notice onclose={() => error = ''}>{error}<button class="text-button" on:click={load}>Retry</button></Notice>{/if}
{#if loading}<Skeleton variant="detail" label="Loading issue timeline" />{:else if detail}
  <div class="flex items-center justify-between gap-3"><span class="eyebrow">{detail.issue.reference}</span><StatusBadge status={detail.issue.status} /></div>
  <h3 class="detail-title">{typeLabels[detail.issue.type]}</h3>
  <p class="location-line"><Icon name="pin" size={16} />{detail.issue.areaName} · {detail.issue.location}</p>
  <p class="reported-at"><Icon name="clock" size={15} /><span>Reported <time datetime={detail.issue.createdAt}>{formatDateTime(detail.issue.createdAt)} IST</time></span></p>
  <p class="detail-description">{detail.issue.description}</p>
  <div class="notice">Unverified resident report. Repair status does not confirm water quality.</div>
  {#if detail.issue.assigneeName}<p class="helper mt-4">Assigned to <strong>{detail.issue.assigneeName}</strong></p>{/if}
  <h3 class="section-label mt-7">Progress timeline</h3>
  <ol class="timeline">{#each detail.events as event (event.id)}<li><span class="timeline-marker" data-status={event.status}><Icon name={statusIcons[event.status]} size={12} /></span><div class="flex flex-wrap justify-between gap-1"><strong>{statusLabels[event.status]}</strong><time datetime={event.createdAt}>{formatDateTime(event.createdAt)} IST</time></div><p>{event.note}</p><span class="helper">{event.actorName}</span></li>{/each}</ol>
  {#if user.role !== 'resident' && nextStep}
    <form class="form-stack update-panel" aria-busy={busy} on:submit|preventDefault={update}>
      <div class="next-step"><h3 class="section-label">Next step</h3><StatusBadge status={nextStep} /></div>
      {#if nextStep === 'assigned'}<label>Assign operator<select use:selectMenu={assigneeId} bind:value={assigneeId} required><option value="">Choose an operator</option>{#each operators as operator}<option value={operator.id}>{operator.name}</option>{/each}</select></label>{/if}
      <label>Progress note<textarea bind:value={note} rows="3" required minlength="3" maxlength="1000" placeholder="Tell the resident what is happening."></textarea></label>
      <button class="button primary" disabled={busy}><Icon name={busy ? 'loader' : statusIcons[nextStep]} spin={busy} size={16} />{busy ? 'Saving…' : `Mark as ${statusLabels[nextStep].toLowerCase()}`}</button>
    </form>
  {/if}
{/if}
