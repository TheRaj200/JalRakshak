<script lang="ts">
  import { notify } from '../../lib/notifications';
  import { selectMenu } from '../../lib/actions/selectMenu';
  import Notice from '../../lib/components/Notice.svelte';
  import Skeleton from '../../lib/components/Skeleton.svelte';
  import { onDestroy } from 'svelte';
  import { pagedList } from '../../lib/pagedList';
  import Pagination from '../../lib/components/Pagination.svelte';
  import { qualitySchema, type Area, type QualityResult } from '@jalrakshak/contracts';
  import { api } from '../../lib/api/client';
  import { errorMessage, formatDate, formatDateTime, todayIST } from '../../lib/format';
  import Modal from '../../lib/components/Modal.svelte';
  import Icon from '../../lib/components/Icon.svelte';
  export let areas: Area[];
  let error = ''; let editing = false; let confirming: QualityResult | null = null; let busy = false;
  let areaId = areas[0]?.id ?? ''; let sampleDate = todayIST(); let labName = ''; let reportReference = ''; let finding = ''; let evidenceUrl = '';
  export let refreshKey = 0;
  const list = pagedList<QualityResult>(async query => { const result = await api.quality(query); return { items: result.results, pagination: result.pagination }; }, 'quality');
  $: list.configure({}, refreshKey);
  $: results = $list.items;
  const load = list.reload;
  async function submit() {
    if (busy) return;
    const parsed = qualitySchema.safeParse({ areaId, sampleDate, labName, reportReference, finding, evidenceUrl });
    if (!parsed.success) { error = parsed.error.issues[0]!.message; return; }
    busy = true; error = '';
    try { await api.createQuality(parsed.data); notify('Lab draft saved', 'The result remains unconfirmed until its evidence is reviewed.'); editing = false; labName = ''; reportReference = ''; finding = ''; evidenceUrl = ''; await load(); } catch (e) { error = errorMessage(e); } finally { busy = false; }
  }
  async function confirm() { if (!confirming || busy) return; busy = true; error = ''; try { await api.confirmQuality(confirming.id); notify('Lab result confirmed', 'Your evidence review has been recorded.'); confirming = null; await load(); } catch (e) { error = errorMessage(e); } finally { busy = false; } }
  onDestroy(list.dispose);
</script>
<div class="notice mb-6"><strong>Lab results are separate from resident reports.</strong> Only confirm a result after checking the linked lab evidence. Repair resolution does not confirm water quality.</div>
{#if (error || $list.error) && !editing && !confirming}<Notice onclose={() => error = ''}>{error || $list.error}<button class="text-button" on:click={load}>Retry</button></Notice>{/if}
{#if !$list.ready}<Skeleton variant="table" />{:else}<section class="panel"><div class="panel-heading"><div><h2>Lab result records</h2><p>Evidence and verification history</p></div><button class="button primary" disabled={!areas.length} on:click={() => { error = ''; editing = true; }}><Icon name="plus" size={16} />Add lab result</button></div>
{#each results as result}<article class="quality-record"><div class="flex flex-wrap justify-between gap-3"><div><h3>{result.areaName}</h3><p class="helper">{result.labName} · {result.reportReference} · Sampled {formatDate(result.sampleDate)}</p></div><span class="status-badge" class:resolved={result.status === 'confirmed'}>{result.status === 'confirmed' ? 'Confirmed lab result' : 'Draft · Not confirmed'}</span></div><p class="detail-description">{result.finding}</p><div class="flex flex-wrap items-center justify-between gap-3"><a class="row-action" href={result.evidenceUrl} target="_blank" rel="noopener noreferrer"><Icon name="eye" size={16} />View lab evidence</a>{#if result.status === 'draft'}<button class="button secondary small" on:click={() => { error = ''; confirming = result; }}><Icon name="shield" size={16} />Review & confirm</button>{:else}<span class="helper">Confirmed by {result.confirmedBy} · {formatDateTime(result.confirmedAt!)} IST</span>{/if}</div></article>{:else}<div class="empty-state"><strong>No lab results recorded</strong><p>Resident complaints will never appear here automatically.</p></div>{/each}<Pagination pagination={$list.pagination} loading={$list.loading} onchange={list.go} /></section>{/if}
{#if editing}<Modal {busy} title="Add lab result" subtitle="New records start as unconfirmed drafts." onclose={() => editing = false}><form class="form-stack" on:submit|preventDefault={submit}>{#if error}<Notice onclose={() => error = ''}>{error}</Notice>{/if}<div class="form-grid"><label>Area<select use:selectMenu={areaId} bind:value={areaId} required>{#each areas as area}<option value={area.id}>{area.name}</option>{/each}</select></label><label>Sample date<input type="date" bind:value={sampleDate} max={todayIST()} required /></label></div><label>Laboratory name<input bind:value={labName} required minlength="2" maxlength="180" /></label><label>Report reference<input bind:value={reportReference} required minlength="2" maxlength="180" /></label><label>Evidence link (HTTPS)<input type="url" bind:value={evidenceUrl} placeholder="https://…" required maxlength="1000" /></label><label>Finding from the lab report<textarea bind:value={finding} rows="4" required minlength="10" maxlength="2000"></textarea></label><div class="dialog-actions"><button type="button" class="button secondary" disabled={busy} on:click={() => editing = false}>Cancel</button><button class="button primary" disabled={busy}><Icon name={busy ? 'loader' : 'save'} spin={busy} size={16} />{busy ? 'Saving…' : 'Save draft'}</button></div></form></Modal>{/if}
{#if confirming}<Modal {busy} title="Confirm lab result?" onclose={() => confirming = null}><p class="mb-4">Confirm that you checked the evidence for <strong>{confirming.reportReference}</strong> from {confirming.labName}. This records your verification; the app does not perform a water test.</p><a class="text-button" href={confirming.evidenceUrl} target="_blank" rel="noopener noreferrer">Open lab evidence</a>{#if error}<Notice onclose={() => error = ''}>{error}</Notice>{/if}<div class="dialog-actions"><button class="button secondary" disabled={busy} on:click={() => confirming = null}>Cancel</button><button class="button primary" disabled={busy} on:click={confirm}><Icon name={busy ? 'loader' : 'shield'} spin={busy} size={16} />{busy ? 'Saving…' : 'Confirm checked result'}</button></div></Modal>{/if}
