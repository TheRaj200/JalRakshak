<script lang="ts">
  import Icon from '../../lib/components/Icon.svelte';
  import { notify } from '../../lib/notifications';
  import { selectMenu } from '../../lib/actions/selectMenu';
  import Notice from '../../lib/components/Notice.svelte';
  import Skeleton from '../../lib/components/Skeleton.svelte';
  import { onMount } from 'svelte';
  import { saveUserSchema, type Area, type Role } from '@jalrakshak/contracts';
  import { api } from '../../lib/api/client';
  import { errorMessage } from '../../lib/format';
  export let id: string | undefined = undefined; export let areas: Area[];
  let name = ''; let email = ''; let role: Role = 'resident'; let areaIds: string[] = []; let password = ''; let active = true; let error = ''; let busy = false; let loading = !!id;
  onMount(async () => { if (!id) return; try { const user = (await api.user(id)).user; if (!user) throw new Error('User not found.'); ({ name, email, role, areaIds, active } = user); } catch (e) { error = errorMessage(e); } finally { loading = false; } });
  async function submit() {
    if (busy) return;
    const parsed = saveUserSchema.safeParse({ name, email, role, areaIds, active, ...(password ? { password } : {}) });
    if (!parsed.success) { error = parsed.error.issues[0]!.message; return; }
    busy = true; error = '';
    try { await api.saveUser(parsed.data, id); notify(id ? 'Account updated' : 'Account created', name); window.location.hash = '/admin/users'; } catch (e) { error = errorMessage(e); } finally { busy = false; }
  }
</script>
<section class="panel form-panel"><div class="panel-heading"><h2>{id ? 'Edit account' : 'New community account'}</h2></div><div class="panel-padding">
{#if loading}<Skeleton variant="form" label="Loading account" />{:else}<form class="form-stack" on:submit|preventDefault={submit}>{#if error}<Notice onclose={() => error = ''}>{error}</Notice>{/if}
<div class="form-grid"><label>Full name<input bind:value={name} required minlength="2" maxlength="100" /></label><label>Email address<input type="email" bind:value={email} required maxlength="254" /></label></div>
<div class="form-grid"><label>Role<select use:selectMenu={role} bind:value={role}><option value="resident">Resident</option><option value="operator">Operator</option><option value="admin">Admin</option></select></label><label>{id ? 'Reset password (optional)' : 'Initial password'}<input type="password" bind:value={password} required={!id} minlength="10" maxlength="128" autocomplete="new-password" /></label></div>
{#if role === 'operator'}<fieldset><legend>Assigned areas</legend><div class="checkbox-grid">{#each areas as area}<label class="checkbox-label"><input type="checkbox" bind:group={areaIds} value={area.id} />{area.name}</label>{/each}</div></fieldset>{/if}
<label class="checkbox-label"><input type="checkbox" bind:checked={active} />Account is active</label>
{#if id}<p class="helper">Saving account changes signs this user out of existing sessions.</p>{/if}
<div class="form-actions"><a class="button secondary" href="#/admin/users">Cancel</a><button class="button primary" disabled={busy}><Icon name={busy ? 'loader' : 'save'} spin={busy} size={16} />{busy ? 'Saving…' : 'Save user'}</button></div>
</form>{/if}</div></section>
