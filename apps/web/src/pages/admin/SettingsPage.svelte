<script lang="ts">
  import Icon from '../../lib/components/Icon.svelte';
  import { notify } from '../../lib/notifications';
  import Notice from '../../lib/components/Notice.svelte';
  import { settingsSchema, type Settings } from '@jalrakshak/contracts';
  import { api } from '../../lib/api/client';
  import { errorMessage } from '../../lib/format';
  export let settings: Settings; export let onupdated: () => void;
  let communityName = settings.communityName; let supportEmail = settings.supportEmail; let allowRegistration = settings.allowRegistration;
  let error = ''; let busy = false;
  async function submit() {
    if (busy) return;
    const parsed = settingsSchema.safeParse({ communityName, supportEmail, allowRegistration });
    if (!parsed.success) { error = parsed.error.issues[0]!.message; return; }
    busy = true; error = '';
    try { await api.saveSettings(parsed.data); notify('Settings saved', 'Community preferences have been updated.'); onupdated(); } catch (e) { error = errorMessage(e); } finally { busy = false; }
  }
</script>
<section class="panel form-panel"><div class="panel-heading"><h2>Community settings</h2></div><form class="form-stack panel-padding" on:submit|preventDefault={submit}>{#if error}<Notice onclose={() => error = ''}>{error}</Notice>{/if}<label>Community name<input bind:value={communityName} required minlength="2" maxlength="100" /></label><label>Support email<input type="email" bind:value={supportEmail} maxlength="254" placeholder="support@example.com" /></label><div class="setting-row"><div><strong>Resident registration</strong><p class="helper">Allow residents to create their own accounts.</p></div><label class="checkbox-label"><input type="checkbox" bind:checked={allowRegistration} /><span class="sr-only">Allow resident registration</span></label></div><div class="setting-row"><div><strong>Schedule timezone</strong><p class="helper">All supply windows use India Standard Time.</p></div><span class="subtle-label">Asia/Kolkata</span></div><div class="form-actions"><button class="button primary" disabled={busy}><Icon name={busy ? 'loader' : 'save'} spin={busy} size={16} />{busy ? 'Saving…' : 'Save settings'}</button></div></form></section>
