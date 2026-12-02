<script lang="ts">
  import { selectMenu } from '../../lib/actions/selectMenu';
  import Notice from '../../lib/components/Notice.svelte';
  import Skeleton from '../../lib/components/Skeleton.svelte';
  import { onDestroy } from 'svelte';
  import { readListState } from '../../lib/viewState';
  import { pagedList } from '../../lib/pagedList';
  import Pagination from '../../lib/components/Pagination.svelte';
  import type { Area, ManagedUser } from '@jalrakshak/contracts';
  import { api } from '../../lib/api/client';
  import { errorMessage } from '../../lib/format';
  import Icon from '../../lib/components/Icon.svelte';
  export let areas: Area[];
  export let refreshKey = 0;
  const saved = readListState('users').filters;
  let search = saved.search || ''; let role = saved.role || '';
  const list = pagedList<ManagedUser>(async (query, filters) => { const result = await api.users(query, filters.role || undefined); return { items: result.users, pagination: result.pagination }; }, 'users');
  $: list.configure({ search, role }, refreshKey);
  $: filtered = $list.items;
  onDestroy(list.dispose);
</script>
{#if $list.error}<Notice>{$list.error}<button class="text-button" on:click={list.reload}>Retry</button></Notice>{/if}
<section class="panel"><div class="panel-heading"><div><h2>Community accounts</h2><p>{$list.pagination.total} users</p></div><a class="button primary" href="#/admin/users/new"><Icon name="plus" size={16} />Create user</a></div><div class="table-toolbar"><label class="search-field"><span class="sr-only">Search users</span><input type="search" maxlength="180" bind:value={search} placeholder="Search name or email" /></label><label><span class="sr-only">Filter role</span><select use:selectMenu={role} bind:value={role}><option value="">All roles</option><option value="resident">Resident</option><option value="operator">Operator</option><option value="admin">Admin</option></select></label></div>{#if !$list.ready}<Skeleton variant="table" />{:else}<div class="table-scroll" aria-busy={$list.loading}><table><thead><tr><th>User</th><th>Role</th><th>Assigned areas</th><th>Account</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>{#each filtered as user}<tr><td><strong>{user.name}</strong><span class="cell-subtext">{user.email}</span></td><td class="capitalize">{user.role}</td><td>{user.role === 'admin' ? 'All areas' : user.areaIds.map(id => areas.find(a => a.id === id)?.name ?? id).join(', ') || '—'}</td><td><span class="status-badge" class:resolved={user.active}>{user.active ? 'Active' : 'Inactive'}</span></td><td><a class="row-action" href={`#/admin/users/${user.id}`} aria-label={`Edit ${user.name}`}><Icon name="edit" size={16} />Edit</a></td></tr>{:else}<tr><td colspan="5" class="empty-state">No matching users.</td></tr>{/each}</tbody></table></div>{/if}<Pagination pagination={$list.pagination} loading={$list.loading} onchange={list.go} /></section>
