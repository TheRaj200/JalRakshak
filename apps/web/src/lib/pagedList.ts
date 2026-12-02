import { writable } from 'svelte/store';
import type { PageInfo, PageQuery } from '@jalrakshak/contracts';
import { errorMessage } from './format';

// Keep the last successful page visible; ignore responses for superseded filters.
export function pagedList<T>(fetchPage: (query: PageQuery, filters: Record<string, string>) => Promise<{ items: T[]; pagination: PageInfo }>) {
  let page = 1, pageSize = 10, serial = 0, disposed = false;
  let filters: Record<string, string> = {}, filterKey = '', revision: unknown;
  let timer: ReturnType<typeof setTimeout>;
  const state = writable({ items: [] as T[], pagination: { page, pageSize, total: 0, totalPages: 1 }, loading: true, ready: false, error: '' });
  async function load() {
    clearTimeout(timer);
    const request = ++serial;
    state.update(s => ({ ...s, loading: true, error: '' }));
    try {
      const result = await fetchPage({ page, pageSize, search: filters.search || '' }, filters);
      if (disposed || request !== serial) return;
      if (page > result.pagination.totalPages) { page = result.pagination.totalPages; await load(); return; }
      state.set({ ...result, ready: true, loading: false, error: '' });
    } catch (e) {
      if (!disposed && request === serial) state.update(s => ({ ...s, loading: false, ready: true, error: errorMessage(e) }));
    }
  }
  return {
    subscribe: state.subscribe,
    configure(next: Record<string, string>, refreshKey: unknown = 0) {
      const key = JSON.stringify(next);
      if (key === filterKey && revision === refreshKey) return;
      const delay = filterKey && next.search !== filters.search ? 300 : 0;
      if (key !== filterKey) page = 1;
      filters = next; filterKey = key; revision = refreshKey;
      ++serial; clearTimeout(timer);
      state.update(s => ({ ...s, loading: true }));
      timer = setTimeout(load, delay);
    },
    go(nextPage: number, size = pageSize) { page = size !== pageSize ? 1 : nextPage; pageSize = size; void load(); },
    reload: load,
    dispose() { disposed = true; ++serial; clearTimeout(timer); },
  };
}
