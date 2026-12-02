import { expect, test } from 'bun:test';
import { nextSupply, reportAge } from '../src/lib/issuePresentation';
import type { Schedule } from '@jalrakshak/contracts';
import { setViewAccount, writeViewState, readListState, clearViewState } from '../src/lib/viewState';
import { pagedList } from '../src/lib/pagedList';
import { Window } from 'happy-dom';

const pause = () => new Promise(resolve => setTimeout(resolve, 10));
test('returning to a list preserves filters and paging per account; changing filters resets the page', async () => {
  const dom = new Window(); Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: dom.sessionStorage });
  setViewAccount('resident-one');
  writeViewState('issues', { page: 3, pageSize: 25, filters: { search: 'park', areaId: 'area-one' } });
  const saved = readListState('issues'); const pages: number[] = [];
  const list = pagedList<string>(async query => { pages.push(query.page); return { items: [], pagination: { page: query.page, pageSize: query.pageSize, total: 100, totalPages: 4 } }; }, 'issues');
  try {
    list.configure(saved.filters); await pause(); expect(pages).toEqual([3]);
    list.configure({ ...saved.filters, areaId: 'area-two' }); await pause(); expect(pages).toEqual([3, 1]);
    list.go(2); await pause(); expect(readListState('issues').page).toBe(2);
    setViewAccount('resident-two'); expect(readListState('issues').page).toBe(1);
    setViewAccount('resident-one'); expect(readListState('issues').pageSize).toBe(25);
    clearViewState(); setViewAccount('resident-one'); expect(readListState('issues').page).toBe(1);
  } finally { list.dispose(); clearViewState(); dom.happyDOM.abort(); }
});

test('supply preview uses IST boundaries and never presents an ended window as next', () => {
  const base = { areaId: 'a', areaName: 'Test', date: '2026-12-02', note: '', updatedAt: '' };
  const windows: Schedule[] = [{ ...base, id: 'ended', startTime: '06:00', endTime: '08:00' }, { ...base, id: 'later', startTime: '12:00', endTime: '13:00' }, { ...base, id: 'current', startTime: '08:00', endTime: '10:00' }];
  expect(nextSupply(windows, Date.parse('2026-12-02T08:00:00+05:30'))?.id).toBe('current');
  expect(nextSupply(windows, Date.parse('2026-12-02T10:00:00+05:30'))?.id).toBe('later');
  expect(nextSupply(windows, Date.parse('2026-12-02T13:00:00+05:30'))).toBeUndefined();
  expect(reportAge('2026-12-02T00:00:00Z', Date.parse('2026-12-03T01:00:00Z'))).toBe('1d ago');
});
