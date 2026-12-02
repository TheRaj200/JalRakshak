<script lang="ts">
  import { selectMenu } from '../../lib/actions/selectMenu';
  import Notice from '../../lib/components/Notice.svelte';
  import Skeleton from '../../lib/components/Skeleton.svelte';
  import { onMount } from 'svelte';
  import type { Area, ManagedUser } from '@jalrakshak/contracts';
  import { api } from '../../lib/api/client';
  import { errorMessage } from '../../lib/format';
  import Icon from '../../lib/components/Icon.svelte';
  export let areas: Area[];
  let users: ManagedUser[] = []; let error = ''; let loading = true; let search = ''; let role = '';
  async function load() { loading = true; error = ''; try { users = (await api.users()).users; } catch (e) { error = errorMessage(e); } finally { loading = false; } }
  $: filtered = users.filter(u => (!role || u.role === role) && `${u.name} ${u.email}`.toLowerCase().includes(search.toLowerCase()));
  onMount(load);
</script>
{#if error}<Notice onclose={() => error = ''}>{error}<button class="text-button" on:click={load}>Retry</button></Notice>{/if}
{#if loading}<Skeleton variant="table" />{:else}<section class="panel"><div class="panel-heading"><div><h2>Community accounts</h2><p>{users.length} users</p></div><a class="button primary" href="#/admin/users/new"><Icon name="plus" size={16} />Create user</a></div><div class="table-toolbar"><label class="search-field"><span class="sr-only">Search users</span><input type="search" bind:value={search} placeholder="Search name or email" /></label><label><span class="sr-only">Filter role</span><select use:selectMenu={role} bind:value={role}><option value="">All roles</option><option value="resident">Resident</option><option value="operator">Operator</option><option value="admin">Admin</option></select></label></div><div class="table-scroll"><table><thead><tr><th>User</th><th>Role</th><th>Assigned areas</th><th>Account</th><th></th></tr></thead><tbody>{#each filtered as user}<tr><td><strong>{user.name}</strong><span class="cell-subtext">{user.email}</span></td><td class="capitalize">{user.role}</td><td>{user.role === 'admin' ? 'All areas' : user.areaIds.map(id => areas.find(a => a.id === id)?.name ?? id).join(', ') || '—'}</td><td><span class="status-badge" class:resolved={user.active}>{user.active ? 'Active' : 'Inactive'}</span></td><td><a class="text-button" href={`#/admin/users/${user.id}`}>Edit</a></td></tr>{:else}<tr><td colspan="5" class="empty-state">{loading ? 'Loading users…' : 'No matching users.'}</td></tr>{/each}</tbody></table></div></section>{/if}
