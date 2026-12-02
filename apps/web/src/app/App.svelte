<script lang="ts">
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

  let user: User | null = null; let initializing = true; let refreshing = false; let error = '';
  let path = window.location.hash.slice(1) || '/login';
  let areas: Area[] = []; let selectedArea = ''; let issues: Issue[] = []; let schedules: Schedule[] = [];
  let settings: Settings = { communityName: 'JalRakshak', supportEmail: '', allowRegistration: true };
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
  async function refresh() {
    if (!user) return;
    const account = user; const requestId = ++generation; const area = selectedArea;
    refreshing = true; error = '';
    try {
      const [areaData, scheduleData, issueData, summary, community] = await Promise.all([api.areas(), api.schedules(area || undefined), api.issues(area || undefined), api.dashboard(area || undefined), api.community()]);
      if (requestId !== generation) return;
      areas = areaData.areas; settings = community; issues = issueData.issues;
      schedules = account.role === 'operator' ? scheduleData.schedules.filter(s => account.areaIds.includes(s.areaId)) : scheduleData.schedules;
      if (account.role === 'operator') {
        // Community totals are public; operator pages show only assigned-area totals.
        const summaries = await Promise.all(areaData.areas.filter(a => account.areaIds.includes(a.id) && (!area || a.id === area)).map(a => api.dashboard(a.id)));
        if (requestId !== generation) return;
        dashboard = summaries.reduce<Dashboard>((all, item) => ({ total: all.total + item.total, open: all.open + item.open, inProgress: all.inProgress + item.inProgress, resolved: all.resolved + item.resolved, areas: [...all.areas, ...item.areas] }), { total: 0, open: 0, inProgress: 0, resolved: 0, areas: [] });
      } else dashboard = summary;
      dataReady = true;
    } catch (e) { if (requestId === generation) error = errorMessage(e); }
    finally { if (requestId === generation) refreshing = false; }
  }
  async function refreshCurrentPage() { await refresh(); viewRevision++; }
  async function login(account: User) { user = account; selectedArea = ''; dataReady = false; navigate(landing(account)); await refresh(); }
  async function logout() {
    try { await api.logout(); clearSession(); } catch (e) { error = errorMessage(e); }
  }
  function clearSession() { generation++; notifications.set([]); setToken(null); user = null; issues = []; schedules = []; selectedArea = ''; dataReady = false; refreshing = false; navigate('/login'); }
  function expired() { clearSession(); error = 'Your session has expired. Please sign in again.'; }
  async function reported(id: string, reference: string) { notify('Report submitted', `${reference} is awaiting operator review.`); navigate(`/resident/issues/${id}`); await refresh(); }
  onMount(() => {
    const hashChange = () => { path = window.location.hash.slice(1) || '/login'; window.scrollTo(0, 0); };
    window.addEventListener('hashchange', hashChange); window.addEventListener('session-expired', expired);
    (async () => {
      try {
        settings = await api.community();
        if (hasSession()) {
          user = (await api.me()).user;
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
      <main id="main-content" tabindex="-1" class="main-content" class:main-content-focused={focusedPage}><div class="page-heading"><div><h1>{title}</h1><p>{detailId ? 'Resident report and repair timeline.' : isUserForm ? 'Account details and permissions.' : descriptions[page]}</p></div><div class="page-actions">{#if showAreaFilter}<label class="area-select"><Icon name="pin" size={16} /><span class="sr-only">Filter by area</span><select use:selectMenu={selectedArea} bind:value={selectedArea} on:change={refresh}><option value="">{user.role === 'operator' ? 'Assigned areas' : 'All areas'}</option>{#each allowedAreas as area}<option value={area.id}>{area.name}</option>{/each}</select></label>{/if}{#if page !== 'report' && page !== 'settings' && !isUserForm}<button class="button secondary refresh-button" disabled={refreshing} on:click={refreshCurrentPage}><Icon name="refresh" size={16} /><span>{refreshing ? 'Updating…' : 'Refresh'}</span></button>{/if}{#if user.role === 'resident' && page === 'home'}<a class="button primary" href="#/resident/report"><Icon name="plus" size={16} />Report issue</a>{/if}</div></div>
      {#if error}<Notice onclose={() => error = ''}>{error}</Notice>{/if}
      {#if !validPage}<section class="panel empty-state"><h2>Page not found</h2><a class="text-button" href={`#${landing(user)}`}>Return to your dashboard</a></section>
      {:else if refreshing && (!dataReady || showAreaFilter)}<Skeleton variant={['home', 'overview', 'stats'].includes(page) ? 'overview' : page === 'report' || isUserForm ? 'form' : 'table'} label="Loading page data" />
      {:else if ['home', 'overview', 'stats'].includes(page)}<OverviewPage {dashboard} {issues} {schedules} {user} statsOnly={page === 'stats'} />
      {:else if page === 'schedules'}<SchedulesPage {schedules} areas={allowedAreas} {user} onupdated={refresh} />
      {:else if page === 'report'}<section class="panel form-panel"><div class="panel-heading"><h2>Report a water issue</h2></div><div class="panel-padding"><ReportForm {areas} initialArea={selectedArea} ondone={reported} /></div></section>
      {:else if detailId}{#key `${detailId}-${viewRevision}`}<a class="back-link" href={`#/${user.role}/${user.role === 'operator' ? 'queue' : 'issues'}`}>Back to {user.role === 'resident' ? 'my issues' : 'issues'}</a><section class="panel detail-panel"><IssueDetail id={detailId} {user} onupdated={refresh} /></section>{/key}
      {:else if page === 'issues' || page === 'queue'}<section class="panel"><IssueTable {issues} role={user.role} /></section>
      {:else if page === 'users' && isUserForm}{#key parts[2]}<UserFormPage id={parts[2] === 'new' ? undefined : parts[2]} {areas} />{/key}
      {:else if page === 'users'}{#key viewRevision}<UsersPage {areas} />{/key}
      {:else if page === 'areas'}<AreasPage {areas} onupdated={refresh} />
      {:else if page === 'quality'}{#key viewRevision}<QualityPage {areas} />{/key}
      {:else if page === 'audit'}{#key viewRevision}<AuditPage />{/key}
      {:else if page === 'settings'}<SettingsPage {settings} onupdated={refresh} />{/if}
      </main>
    </div>
  </div>
{/if}
