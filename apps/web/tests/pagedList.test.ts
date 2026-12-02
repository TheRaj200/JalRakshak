import { expect, test } from 'bun:test';
import { get } from 'svelte/store';
import { pagedList } from '../src/lib/pagedList';
import type { PageInfo } from '@jalrakshak/contracts';

const pause = (ms = 10) => new Promise(resolve => setTimeout(resolve, ms));
const result = (items: string[], page = 1, total = 30) => ({ items, pagination: { page, pageSize: 10, total, totalPages: Math.max(1, Math.ceil(total / 10)) } });

test('keeps previous rows during paging; stale replies cannot overwrite new filters', async () => {
  const pending: Array<(value: { items: string[]; pagination: PageInfo }) => void> = [];
  const list = pagedList<string>(() => new Promise(resolve => pending.push(resolve)));
  try {
    list.configure({ areaId: 'one' }); await pause();
    pending[0]!(result(['first'])); await pause();
    list.go(2); expect(get(list).items).toEqual(['first']); expect(get(list).loading).toBe(true);
    list.configure({ areaId: 'two' }); await pause();
    pending[2]!(result(['new area'])); await pause();
    pending[1]!(result(['stale page'], 2)); await pause();
    expect(get(list).items).toEqual(['new area']); expect(get(list).pagination.page).toBe(1);
  } finally { list.dispose(); }
});

test('search is debounced and size changes reset to page one', async () => {
  const queries: Array<{ page: number; pageSize: number; search: string }> = [];
  const list = pagedList<string>(async query => { queries.push(query); return { items: [], pagination: { ...query, total: 100, totalPages: Math.ceil(100 / query.pageSize) } }; });
  try {
    list.configure({ search: '' }); await pause();
    list.go(3); await pause();
    list.configure({ search: 'le' }); list.configure({ search: 'leak' });
    await pause(340);
    expect(queries.map(q => q.search)).toEqual(['', '', 'leak']);
    expect(queries[2]!.page).toBe(1);
    list.go(3, 25); await pause(); expect(queries[3]).toEqual({ page: 1, pageSize: 25, search: 'leak' });
  } finally { list.dispose(); }
});

test('clamps a deleted last page; failed requests retain rows and can retry', async () => {
  let failing = false; const pages: number[] = [];
  const list = pagedList<string>(async query => { pages.push(query.page); if (failing) throw new Error('Offline'); return result(['retained'], query.page, 10); });
  try {
    list.configure({}); await pause(); list.go(2); await pause();
    expect(pages).toEqual([1, 2, 1]); expect(get(list).pagination.page).toBe(1);
    failing = true; await list.reload(); expect(get(list).error).toBe('Offline'); expect(get(list).items).toEqual(['retained']);
    failing = false; await list.reload(); expect(get(list).error).toBe('');
  } finally { list.dispose(); }
});

test('disposed pages ignore pending responses and queued searches', async () => {
  let resolve!: (value: ReturnType<typeof result>) => void;
  const list = pagedList<string>(() => new Promise(done => resolve = done));
  list.configure({ search: '' }); await pause(); list.dispose();
  resolve(result(['must not appear'])); await pause(); expect(get(list).items).toEqual([]);
});
