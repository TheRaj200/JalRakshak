<script lang="ts">
  import { onDestroy } from 'svelte';
  import Notice from '../../lib/components/Notice.svelte';
  import type { User } from '@jalrakshak/contracts';
  import { api, setToken } from '../../lib/api/client';
  import { errorMessage } from '../../lib/format';
  export let ondone: (user: User) => void;
  let email = ''; let password = ''; let busy = false; let error = ''; let showPassword = false;
  let waiting = false;
  let waitingTimer: ReturnType<typeof setTimeout>;
  onDestroy(() => clearTimeout(waitingTimer));
  const demo = import.meta.env.VITE_DEMO_MODE === 'true';
  async function submit() {
    if (busy) return;
    busy = true; error = ''; waiting = false;
    waitingTimer = setTimeout(() => waiting = true, 8000);
    try { const result = await api.login(email, password); setToken(result.token); ondone(result.user); }
    catch (e) { error = errorMessage(e); } finally { busy = false; waiting = false; clearTimeout(waitingTimer); }
  }
  async function loginDemo(role: string) {
    if (busy) return;
    email = `${role}@jalrakshak.demo`;
    password = 'JalDemo@2026';
    await submit();
  }
</script>
<form on:submit|preventDefault={submit} class="form-stack" aria-busy={busy}>
  {#if error}<Notice onclose={() => error = ''}>{error}</Notice>{/if}
  <label>Email address<input type="email" bind:value={email} autocomplete="username" required placeholder="you@example.com" maxlength="254" /></label>
  <div class="password-field"><label for="login-password">Password</label><div class="password-input"><input id="login-password" type={showPassword ? 'text' : 'password'} bind:value={password} autocomplete="current-password" required maxlength="128" placeholder="Enter your password" /><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} on:click={() => showPassword = !showPassword}>{showPassword ? 'Hide' : 'Show'}</button></div></div>
  <button class="button primary full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
  {#if waiting}<p class="waiting-hint" role="status">This is taking longer than usual. Your sign-in is still in progress.</p>{/if}
  {#if demo}
    <div class="demo-accounts" role="group" aria-label="Demo accounts"><p>Try a demo account</p><div class="flex flex-wrap gap-2 mt-3">{#each ['resident', 'operator', 'admin'] as role}<button type="button" class="button small secondary capitalize" disabled={busy} on:click={() => loginDemo(role)}>{role}</button>{/each}</div></div>
  {/if}
</form>
