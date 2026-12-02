<script lang="ts">
  import Notice from '../lib/components/Notice.svelte';
  import { registerSchema, type User } from '@jalrakshak/contracts';
  import { api } from '../lib/api/client';
  import { errorMessage } from '../lib/format';
  import Icon from '../lib/components/Icon.svelte';
  import LoginForm from '../features/auth/LoginForm.svelte';
  export let onlogin: (user: User) => void;
  export let registrationAllowed = true;
  let register = false; let name = ''; let email = ''; let password = ''; let error = ''; let message = ''; let busy = false;
  async function submit() {
    if (busy) return;
    const parsed = registerSchema.safeParse({ name, email, password });
    if (!parsed.success) { error = parsed.error.issues[0]!.message; return; }
    busy = true; error = '';
    try { await api.register(parsed.data); register = false; message = 'Account created. Sign in to continue.'; } catch (e) { error = errorMessage(e); } finally { busy = false; }
  }
</script>
<main class="auth-layout">
  <div class="auth-frame">
  <section class="auth-intro">
    <a class="brand" href="#/login"><span class="brand-mark"><Icon name="drop" size={23} /></span>JalRakshak</a>
    <div class="auth-heading"><h1>Community water,<br />all in one place.</h1><p>Check supply. Report issues.<br />Follow every repair.</p></div>
    <svg class="auth-illustration" viewBox="0 0 380 250" fill="none" aria-hidden="true">
      <path d="M22 208H358" stroke="#aec4d7" stroke-width="2" />
      <path d="M46 208V103L96 76L146 103V208" fill="#e9f2fa" stroke="#84a7c2" stroke-width="2" stroke-linejoin="round" />
      <path d="M73 208V167H116V208M71 116H85V137H71ZM106 116H120V137H106Z" stroke="#84a7c2" stroke-width="2" />
      <path d="M223 208V90H330V208" fill="#e9f2fa" stroke="#84a7c2" stroke-width="2" />
      <path d="M242 109H261V132H242ZM291 109H310V132H291ZM242 153H261V176H242ZM291 153H310V176H291Z" fill="#d0e3f2" />
      <path d="M266 208V177H286V208" stroke="#84a7c2" stroke-width="2" />
      <path d="M161 85H211M171 85V165M201 85V165M167 126H205" stroke="#7c9fb9" stroke-width="3" stroke-linecap="round" />
      <rect x="156" y="39" width="61" height="47" rx="10" fill="var(--teal)" />
      <path d="M157 62C172 53 190 73 216 59V76Q216 85 207 85H166Q157 85 157 76Z" fill="#63a79a" />
      <path d="M186 165V228H96V208M186 228H278V208" stroke="#326a98" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
      <path d="M187 13V26M168 18L174 29M206 18L200 29" stroke="#84a7c2" stroke-width="2" stroke-linecap="round" />
    </svg>
  </section>
  <section class="auth-main"><div class="auth-card"><h2>{register ? 'Create an account' : 'Welcome back'}</h2><p class="auth-description">{register ? 'Get started with your resident account.' : 'Sign in to your community dashboard.'}</p>
    {#if message}<Notice kind="success" onclose={() => message = ''}>{message}</Notice>{/if}
    {#if register}<form class="form-stack" on:submit|preventDefault={submit}>
      {#if error}<Notice onclose={() => error = ''}>{error}</Notice>{/if}
      <label>Full name<input bind:value={name} autocomplete="name" required minlength="2" maxlength="100" /></label>
      <label>Email address<input type="email" bind:value={email} autocomplete="email" required maxlength="254" /></label>
      <label>Password<input type="password" bind:value={password} autocomplete="new-password" required minlength="10" maxlength="128" /><span class="helper">At least 10 characters.</span></label>
      <button class="button primary full" disabled={busy}>{busy ? 'Creating account…' : 'Create resident account'}</button>
    </form>{:else}<LoginForm ondone={onlogin} />{/if}
    {#if registrationAllowed || register}<p class="auth-switch">{register ? 'Already registered?' : 'New here?'} <button class="text-button" on:click={() => { register = !register; error = ''; message = ''; }}>{register ? 'Sign in' : 'Create an account'}</button></p>{/if}
  </div></section>
  </div>
</main>
