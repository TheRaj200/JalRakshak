import { afterAll, beforeAll, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { compile } from 'svelte/compiler';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { unlink } from 'node:fs/promises';

let dom: Window;
let ui: { App: any; setToken: any; Pagination: any; Modal: any; mount: any; unmount: any; flushSync: any };
const flush = () => new Promise(resolve => setTimeout(resolve, 0));
beforeAll(async () => {
  dom = new Window();
  for (const key of ['window', 'document', 'sessionStorage', 'customElements', 'Node', 'Element', 'HTMLElement', 'HTMLMediaElement', 'HTMLSelectElement', 'HTMLOptionElement', 'SVGElement', 'Text', 'Comment', 'DocumentFragment', 'MutationObserver', 'Event', 'CustomEvent', 'navigator']) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value: key === 'window' ? dom : (dom as any)[key] });
  dom.HTMLElement.prototype.showPopover = function () { this.setAttribute('data-open', 'true'); };
  dom.HTMLElement.prototype.hidePopover = function () { this.removeAttribute('data-open'); };
  dom.HTMLElement.prototype.scrollIntoView = function () {};
  const entry = resolve('apps/web/tests/.component-' + crypto.randomUUID() + '.ts');
  try {
    await Bun.write(entry, "export { default as App } from '../src/app/App.svelte'; export { setToken } from '../src/lib/api/client'; export { default as Pagination } from '../src/lib/components/Pagination.svelte'; export { default as Modal } from '../src/lib/components/Modal.svelte'; export { mount, unmount, flushSync } from 'svelte';");
    const bundle = await Bun.build({ entrypoints: [entry], target: 'browser', define: { 'import.meta.env': JSON.stringify({ VITE_API_URL: '', VITE_DEMO_MODE: 'true' }) }, conditions: ['browser'], plugins: [{ name: 'svelte-components', setup(build) { build.onLoad({ filter: /\.svelte$/ }, async args => ({ contents: compile(await Bun.file(args.path).text(), { filename: args.path, generate: 'client' }).js.code, loader: 'js' })); } }] });
    if (!bundle.success) throw new Error(bundle.logs.join('\n'));
    await Bun.write(entry + '.js', await bundle.outputs[0]!.text());
    ui = await import(pathToFileURL(entry + '.js').href);
  } finally { await unlink(entry).catch(() => {}); await unlink(entry + '.js').catch(() => {}); }
});
afterAll(() => { dom?.happyDOM.abort(); });

test('pagination renders 10/25/50 instead of a placeholder and keyboard changes the page size', async () => {
  for (const pageSize of [10, 25, 50]) {
    const target = document.createElement('div'); document.body.append(target);
    let changed: number[] = [];
    const instance = ui.mount(ui.Pagination, { target, props: { pagination: { page: 1, pageSize, total: 100, totalPages: Math.ceil(100 / pageSize) }, onchange: (page: number, size: number) => changed = [page, size] } });
    ui.flushSync(); await flush();
    const trigger = target.querySelector<HTMLButtonElement>('.select-trigger')!;
    expect(trigger.textContent).toBe(String(pageSize));
    expect(target.querySelector('select')!.value).toBe(String(pageSize));
    trigger.click();
    trigger.dispatchEvent(new dom.KeyboardEvent('keydown', { key: 'End', bubbles: true }) as unknown as Event);
    trigger.dispatchEvent(new dom.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }) as unknown as Event);
    ui.flushSync(); await flush();
    expect(changed).toEqual([1, 50]);
    await ui.unmount(instance); target.remove();
  }
});

test('empty pagination stays valid and disables unavailable previous/next actions', async () => {
  const target = document.createElement('div'); document.body.append(target);
  const instance = ui.mount(ui.Pagination, { target, props: { pagination: { page: 1, pageSize: 10, total: 0, totalPages: 1 }, onchange: () => {} } });
  ui.flushSync(); await flush();
  expect(target.textContent).toContain('0–0 of 0');
  expect(target.querySelector<HTMLButtonElement>('[aria-label="Previous page"]')!.disabled).toBe(true);
  expect(target.querySelector<HTMLButtonElement>('[aria-label="Next page"]')!.disabled).toBe(true);
  expect(target.textContent).not.toContain('Choose an option');
  await ui.unmount(instance); target.remove();
});

test('role pages render shared controls without duplicate refresh or missing selected values', async () => {
  const originalFetch = globalThis.fetch;
  let role = 'admin';
  const area = { id: 'a', name: 'Test area', ward: 'Ward 1' };
  const user = () => ({ id: role + '-test', name: 'Test Person', email: 'test@example.test', role, areaIds: ['a'], active: true });
  const issue = { id: 'issue-1', reference: 'JR-TEST', areaId: 'a', areaName: 'Test area', type: 'leak', location: 'Park entrance', description: 'Synthetic UI test report.', status: 'reported', assigneeId: null, assigneeName: null, createdAt: '2026-12-02T00:00:00Z', updatedAt: '2026-12-02T00:00:00Z', reportSource: 'resident', verification: 'unverified' };
  globalThis.fetch = (async (input: string) => {
    const url = new URL(input, 'http://localhost'); const path = url.pathname;
    const pagination = { page: 1, pageSize: Number(url.searchParams.get('pageSize') || 10), total: 1, totalPages: 1 };
    let payload: any = {};
    if (path.endsWith('/community')) payload = { communityName: 'Test', supportEmail: '', allowRegistration: true };
    else if (path.endsWith('/auth/me')) payload = { user: user() };
    else if (path.endsWith('/areas')) payload = { areas: [area] };
    else if (path.endsWith('/operators')) payload = { operators: [{ id: 'operator-test', name: 'Operator' }] };
    else if (path.endsWith('/dashboard')) payload = { total: 1, open: 1, resolved: 0, inProgress: 0, areas: [{ areaId: 'a', areaName: 'Test area', open: 1, resolved: 0, inProgress: 0 }] };
    else if (path.endsWith('/issues/issue-1')) payload = { issue, events: [{ id: 'event', status: 'reported', note: 'Reported.', actorName: 'Resident', createdAt: issue.createdAt }] };
    else if (path.endsWith('/issues')) payload = { issues: [issue], pagination };
    else if (path.endsWith('/schedules')) payload = { schedules: [], pagination: { ...pagination, total: 0 } };
    else if (path.endsWith('/admin/users/user-1')) payload = { user: { ...user(), id: 'user-1', role: 'resident' } };
    else if (path.endsWith('/admin/users')) payload = { users: [user()], pagination };
    else if (path.endsWith('/admin/quality')) payload = { results: [], pagination: { ...pagination, total: 0 } };
    else if (path.endsWith('/admin/audit')) payload = { entries: [], pagination: { ...pagination, total: 0 } };
    return new Response(JSON.stringify(payload), { headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  try {
    for (const [account, routes] of [
      ['resident', ['home', 'schedules', 'report', 'issues', 'issues/issue-1']],
      ['operator', ['queue', 'schedules', 'stats', 'issues/issue-1']],
      ['admin', ['overview', 'users', 'users/new', 'users/user-1', 'areas', 'issues', 'issues/issue-1', 'schedules', 'quality', 'audit', 'settings']],
    ] as const) {
      role = account; ui.setToken('component-test-session'); window.location.hash = '/' + role + '/' + routes[0];
      const target = document.createElement('div'); document.body.append(target);
      const instance = ui.mount(ui.App, { target });
      for (const route of routes) {
        window.location.hash = '/' + role + '/' + route;
        await new Promise(resolve => setTimeout(resolve, 25)); ui.flushSync(); await flush();
        expect(target.querySelector('h1')).not.toBeNull();
        expect(target.textContent).not.toContain('Page not found');
        expect(target.textContent).not.toContain('Choose an option');
        const refresh = [...target.querySelectorAll('button')].filter(button => button.textContent?.trim() === 'Refresh');
        expect(refresh.length).toBeLessThanOrEqual(1);
        if (role === 'resident' && route === 'home') expect(target.textContent).toContain('Next published supply');
        if (role === 'operator' && route === 'queue') { expect(target.textContent).toContain('Oldest first'); expect(target.textContent).toContain('Acknowledge'); }
        if (role === 'admin' && route === 'areas') {
          const add = [...target.querySelectorAll('button')].find(button => button.textContent?.includes('Create area'))!;
          add.click(); ui.flushSync(); await flush();
          const dialog = target.querySelector('dialog')!;
          expect(dialog.getAttribute('aria-labelledby')).toBeTruthy();
          expect(dialog.querySelector('.dialog-actions')?.textContent).toContain('Cancel');
          expect(dialog.querySelector('.dialog-actions')?.textContent).toContain('Save area');
          dialog.querySelector<HTMLButtonElement>('[aria-label="Close dialog"]')!.click(); ui.flushSync();
        }
      }
      await ui.unmount(instance); target.remove(); ui.setToken(null);
    }
  } finally { globalThis.fetch = originalFetch; }
});


test('dialogs have an accessible name and block dismissal during a pending save', async () => {
  for (const busy of [true, false]) {
    const target = document.createElement('div'); document.body.append(target);
    let closed = 0;
    const instance = ui.mount(ui.Modal, { target, props: { title: 'Save service area', busy, onclose: () => closed++ } });
    ui.flushSync(); await flush();
    const dialog = target.querySelector('dialog')!;
    expect(target.querySelector('#' + dialog.getAttribute('aria-labelledby'))!.textContent).toBe('Save service area');
    expect(target.querySelector<HTMLButtonElement>('[aria-label="Close dialog"]')!.disabled).toBe(busy);
    dialog.dispatchEvent(new dom.Event('cancel', { cancelable: true }) as unknown as Event);
    expect(closed).toBe(busy ? 0 : 1);
    await ui.unmount(instance); target.remove();
  }
});
