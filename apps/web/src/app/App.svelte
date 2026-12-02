<script lang="ts">
  import { setViewAccount, readViewState, writeViewState, clearViewState } from '../lib/viewState';
  import ResidentHome from '../pages/ResidentHome.svelte';
  import { selectMenu } from '../lib/actions/selectMenu';
  import Notice from '../lib/components/Notice.svelte';
  import Notifications from '../lib/components/Notifications.svelte';
  import { notify, notifications } from '../lib/notifications';
  import { onMount } from 'svelte';
  import type { Area, Dashboard, Issue, Schedule, Settings, User } from '@jalrakshak/contracts';
  import { api, hasSession, setToken, ApiError } from '../lib/api/client';
  import { errorMessage } from '../lib/format';
  import Icon from '../lib/components/Icon.svelte';
  import Skeleton from '../lib/components/Skeleton.svelte';
  import AuthPage from '../pages/AuthPage.svelte';
  import OverviewPage from '../pages/OverviewPage.svelte';
  import SchedulesPage from '../pages/SchedulesPage.svelte';
  import IssueTable from '../features/issues/IssueTable.svelte';
  import ReportForm from '../features/issues/ReportForm.svelte';
  import IssueDetail from '../features/issues/IssueDetail.svelte';
  import UsersPage from '../pages/admin/UsersPage.svelte';
  import UserFormPage from '../pages/admin/UserFormPage.svelte';
  import AreasPage from '../pages/admin/AreasPage.svelte';
  import QualityPage from '../pages/admin/QualityPage.svelte';
  import AuditPage from '../pages/admin/AuditPage.svelte';
  import SettingsPage from '../pages/admin/SettingsPage.svelte';

  let user: User | null = null; let initializing = hasSession(); let refreshing = false; let error = '';
  let path = window.location.hash.slice(1) || '/login';
  let areas: Area[] = []; let selectedArea = ''; let issues: Issue[] = []; let schedules: Schedule[] = [];
  let settings: Settings = { communityName: 'JalRakshak', supportEmail: '', allowRegistration: false };
  let dashboard: Dashboard = { total: 0, open: 0, inProgress: 0, resolved: 0, areas: [] };
  let dataReady = false; let generation = 0; let viewRevision = 0;
  const nav = {
    resident: [{ id: 'home', label: 'Overview', icon: 'grid' }, { id: 'schedules', label: 'Supply schedule', icon: 'calendar' }, { id: 'report', label: 'Report issue', icon: 'plus' }, { id: 'issues', label: 'My issues', icon: 'report' }],
    operator: [{ id: 'queue', label: 'Queue / Inbox', icon: 'report' }, { id: 'schedules', label: 'Manage schedule', icon: 'calendar' }, { id: 'stats', label: 'Area stats', icon: 'grid' }],
    admin: [{ id: 'overview', label: 'Overview', icon: 'grid' }, { id: 'users', label: 'Manage users', icon: 'user' }, { id: 'areas', label: 'Manage areas', icon: 'pin' }, { id: 'issues', label: 'All issues', icon: 'report' }, { id: 'schedules', label: 'All schedules', icon: 'calendar' }, { id: 'quality', label: 'Water quality results', icon: 'drop' }, { id: 'audit', label: 'Audit log', icon: 'shield' }, { id: 'settings', label: 'Settings', icon: 'tool' }],
  };
  const descriptions: Record<string, string> = { home: 'Supply and issue activity across your community.', overview: 'Community-wide supply and repair activity.', schedules: 'Area-wise water supply windows and notices.', report: 'Report a leak, low pressure or missed supply.', issues: 'Track reports and their repair progress.', queue: 'Review and act on reports in your assigned areas.', stats: 'Open and resolved issues in your assigned areas.', users: 'Accounts, roles and area access.', areas: 'Manage the areas your community serves.', quality: 'Lab evidence and confirmed results.', audit: 'An accountable record of community operations.', settings: 'Community preferences and registration.' };
  const landing = (account: User) => `/${account.role}/${account.role === 'resident' ? 'home' : account.role === 'operator' ? 'queue' : 'overview'}`;
  $: parts = path.split('/').filter(Boolean);
  $: page = parts[1] || 'home';
  $: detailId = page === 'issues' ? parts[2] : undefined;
  $: isUserForm = page === 'users' && !!parts[2];
  $: allowedAreas = user?.role === 'operator' ? areas.filter(a => user?.areaIds.includes(a.id)) : areas;
  $: activeNav = detailId && user?.role === 'operator' ? 'queue' : page;
  $: validPage = !!user && parts[0] === user.role && (nav[user.role].some(n => n.id === page) || user.role === 'operator' && !!detailId) && (parts.length <= 2 || !!detailId || isUserForm);
  $: title = detailId ? 'Issue detail' : isUserForm ? parts[2] === 'new' ? 'Create user' : 'Edit user' : user ? nav[user.role].find(n => n.id === page)?.label ?? 'Page not found' : '';
  $: showAreaFilter = ['home', 'overview', 'stats', 'schedules', 'issues', 'queue'].includes(page) && !detailId;
  $: focusedPage = page === 'report' || page === 'settings' || isUserForm || !!detailId;

  function navigate(next: string) { window.location.hash = next; path = next; window.scrollTo(0, 0); }
  let metadataAt = 0;
  let metadataRequest: Promise<void> | null = null;
  async function metadata(force = false) {
    if (!force && Date.now() - metadataAt < 60000) return;
    if (!metadataRequest) metadataRequest = Promise.all([api.areas(), api.community()]).then(([areaData, community]) => {
      areas = areaData.areas; settings = community; metadataAt = Date.now();
    }).finally(() => { metadataRequest = null; });
    await metadataRequest;
  }
  async function refresh(forceMetadata = false) {
    if (!user) return;
    const account = user; const requestId = ++generation; const area = selectedArea;
    const currentPage = path.split('/')[2];
    refreshing = true; error = '';
    try {
      const overview = ['home', 'overview', 'stats'].includes(currentPage);
      const [summary, recentIssues, nextSchedules] = await Promise.all([
        overview ? api.dashboard(area || undefined) : null,
        overview && currentPage !== 'stats' ? api.issues(area || undefined, undefined, { pageSize: 4, sort: account.role === 'resident' ? 'updated' : 'newest' }) : null,
        overview && currentPage !== 'stats' ? api.schedules(area || undefined, { pageSize: 3, upcoming: 1 }, account.role === 'operator' ? account.areaIds : undefined) : null,
        metadata(forceMetadata),
      ]);
      if (requestId !== generation) return;
      if (recentIssues) issues = recentIssues.issues;
      if (nextSchedules) schedules = nextSchedules.schedules;
      if (summary) {
        if (account.role === 'operator') {
          const assigned = summary.areas.filter(a => account.areaIds.includes(a.areaId));
          dashboard = { areas: assigned, total: assigned.reduce((n, a) => n + a.open + a.resolved, 0), open: assigned.reduce((n, a) => n + a.open, 0), resolved: assigned.reduce((n, a) => n + a.resolved, 0), inProgress: assigned.reduce((n, a) => n + a.inProgress, 0) };
        } else dashboard = summary;
      }
      dataReady = true;
    } catch (e) { if (requestId === generation) error = errorMessage(e); }
    finally { if (requestId === generation) refreshing = false; }
  }
  function restoreArea(account: User) { setViewAccount(account.id); const saved = readViewState<unknown>('selected-area', ''); selectedArea = typeof saved === 'string' && (account.role !== 'operator' || account.areaIds.includes(saved)) ? saved : ''; }
  function changeArea() { writeViewState('selected-area', selectedArea); void refresh(); }
  async function refreshCurrentPage() { viewRevision++; await refresh(true); }
  async function login(account: User) { user = account; restoreArea(account); dataReady = false; navigate(landing(account)); await refresh(); }
  async function logout() {
    try { await api.logout(); clearSession(); } catch (e) { error = errorMessage(e); }
  }
  function clearSession() { generation++; metadataAt = 0; notifications.set([]); clearViewState(); setToken(null); user = null; issues = []; schedules = []; selectedArea = ''; dataReady = false; refreshing = false; navigate('/login'); }
  function expired() { clearSession(); error = 'Your session has expired. Please sign in again.'; }
  async function reported(id: string, reference: string) { notify('Report submitted', `${reference} is awaiting operator review.`); navigate(`/resident/issues/${id}`); await refresh(); }
  onMount(() => {
    const hashChange = () => { const next = window.location.hash.slice(1) || '/login'; if (next !== path) { path = next; void refresh(); } window.scrollTo(0, 0); };
    window.addEventListener('hashchange', hashChange); window.addEventListener('session-expired', expired);
    (async () => {
      try {
        if (!hasSession()) { void api.community().then(value => settings = value).catch(e => error = errorMessage(e)); return; }
        if (hasSession()) {
          user = (await api.me()).user; restoreArea(user);
          if (path === '/login' || parts[0] !== user.role) navigate(landing(user));
          await refresh();
        }
      } catch (e) { if (e instanceof ApiError && e.status === 401) clearSession(); else error = errorMessage(e); }
      finally { initializing = false; }
    })();
    return () => { window.removeEventListener('hashchange', hashChange); window.removeEventListener('session-expired', expired); };
  });
</script>

<Notifications />
<svelte:head><title>{user ? `${title} · ` : ''}JalRakshak</title></svelte:head>
{#if initializing}<main class="startup"><div class="startup-card"><span class="brand"><span class="brand-mark"><Icon name="drop" size={23} /></span>JalRakshak</span><Skeleton variant="auth" label="Loading your session" /></div></main>
{:else if !user}
  {#if error}<div class="connection-feedback"><Notice title="Connection unavailable" onclose={() => error = ''}>{error}<button type="button" class="text-button" on:click={() => window.location.reload()}>Retry connection</button></Notice></div>{/if}
  <AuthPage onlogin={login} registrationAllowed={settings.allowRegistration} />
{:else}
  <a class="skip-link" href="#main-content" on:click|preventDefault={() => { document.getElementById('main-content')?.focus(); document.getElementById('main-content')?.scrollIntoView(); }}>Skip to content</a>
  <div class="app-layout">
    <aside class="sidebar"><a class="brand" href={`#${landing(user)}`}><span class="brand-mark"><Icon name="drop" size={22} /></span>JalRakshak</a>
      <nav aria-label="Main navigation">{#each nav[user.role] as item}<a href={`#/${user.role}/${item.id}`} class:active={activeNav === item.id} aria-current={activeNav === item.id ? 'page' : undefined}><Icon name={item.icon} size={18} /><span>{item.label}</span></a>{/each}</nav>
      <div class="sidebar-bottom"><div class="account"><span class="avatar">{user.name.split(' ').slice(0, 2).map(n => n[0]).join('')}</span><div><strong>{user.name}</strong><span class="capitalize">{user.role}</span></div><button class="icon-button" aria-label="Sign out" title="Sign out" on:click={logout}><Icon name="logout" size={18} /></button></div></div>
    <button class="icon-button mobile-signout" aria-label="Sign out" on:click={logout}><Icon name="logout" size={18} /></button></aside>
    <div class="main-shell">
      <main id="main-content" tabindex="-1" class="main-content" class:main-content-focused={focusedPage}><div class="page-heading"><div><h1>{title}</h1><p>{detailId ? 'Resident report and repair timeline.' : isUserForm ? 'Account details and permissions.' : descriptions[page]}</p></div><div class="page-actions">{#if showAreaFilter}<label class="area-select"><Icon name="pin" size={16} /><span class="sr-only">Filter by area</span><select use:selectMenu={selectedArea} bind:value={selectedArea} on:change={changeArea}><option value="">{user.role === 'operator' ? 'Assigned areas' : 'All areas'}</option>{#each allowedAreas as area}<option value={area.id}>{area.name}</option>{/each}</select></label>{/if}{#if page !== 'report' && page !== 'settings' && !isUserForm}<button class="button secondary refresh-button" disabled={refreshing} on:click={refreshCurrentPage}><Icon name="refresh" spin={refreshing} size={16} /><span>{refreshing ? 'Updating…' : 'Refresh'}</span></button>{/if}{#if user.role === 'resident' && page === 'home'}<a class="button primary" href="#/resident/report"><Icon name="plus" size={16} />Report issue</a>{/if}</div></div>
      {#if error}<Notice onclose={() => error = ''}>{error}</Notice>{/if}
      {#if !validPage}<section class="panel empty-state"><h2>Page not found</h2><a class="text-button" href={`#${landing(user)}`}>Return to your dashboard</a></section>
      {:else if refreshing && !dataReady}<Skeleton variant={['home', 'overview', 'stats'].includes(page) ? 'overview' : page === 'report' || isUserForm ? 'form' : 'table'} label="Loading page data" />
      {:else if page === 'home' && user.role === 'resident'}<ResidentHome {dashboard} {issues} {schedules} {user} areaName={areas.find(a => a.id === selectedArea)?.name ?? ''} busy={refreshing} />
      {:else if ['home', 'overview', 'stats'].includes(page)}<OverviewPage {dashboard} {issues} {schedules} {user} statsOnly={page === 'stats'} />
      {:else if page === 'schedules'}<SchedulesPage areaId={selectedArea} refreshKey={viewRevision} areas={allowedAreas} {user} onupdated={() => refresh()} />
      {:else if page === 'report'}<section class="panel form-panel"><div class="panel-heading"><h2>Report a water issue</h2></div><div class="panel-padding"><ReportForm {areas} initialArea={selectedArea} ondone={reported} /></div></section>
      {:else if detailId}{#key `${detailId}-${viewRevision}`}<a class="back-link" href={`#/${user.role}/${user.role === 'operator' ? 'queue' : 'issues'}`}>Back to {user.role === 'resident' ? 'my issues' : 'issues'}</a><section class="panel detail-panel"><IssueDetail id={detailId} {user} onupdated={refresh} /></section>{/key}
      {:else if page === 'issues' || page === 'queue'}<section class="panel"><IssueTable areaId={selectedArea} refreshKey={viewRevision} role={user.role} /></section>
      {:else if page === 'users' && isUserForm}{#key parts[2]}<UserFormPage id={parts[2] === 'new' ? undefined : parts[2]} {areas} />{/key}
      {:else if page === 'users'}<UsersPage {areas} refreshKey={viewRevision} />
      {:else if page === 'areas'}<AreasPage {areas} onupdated={() => refresh(true)} />
      {:else if page === 'quality'}<QualityPage {areas} refreshKey={viewRevision} />
      {:else if page === 'audit'}<AuditPage refreshKey={viewRevision} />
      {:else if page === 'settings'}<SettingsPage {settings} onupdated={() => refresh(true)} />{/if}
      </main>
    </div>
  </div>
{/if}
