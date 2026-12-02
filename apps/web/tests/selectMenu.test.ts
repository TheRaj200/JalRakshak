import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { selectMenu } from '../src/lib/actions/selectMenu';

let dom: Window;
let control: ReturnType<typeof selectMenu>;
let select: HTMLSelectElement;
const flush = () => new Promise(resolve => setTimeout(resolve, 0));
const trigger = () => document.querySelector<HTMLButtonElement>('.select-trigger')!;
const key = (value: string) => trigger().dispatchEvent(new dom.KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true }) as unknown as Event);

beforeEach(async () => {
  dom = new Window();
  Object.assign(globalThis, { window: dom, document: dom.document, HTMLElement: dom.HTMLElement, SVGElement: dom.SVGElement, MutationObserver: dom.MutationObserver, Event: dom.Event });
  // The test exercises state and events, not browser top-layer layout.
  dom.HTMLElement.prototype.showPopover = function () { this.setAttribute('data-open', 'true'); };
  dom.HTMLElement.prototype.hidePopover = function () { this.removeAttribute('data-open'); };
  dom.HTMLElement.prototype.scrollIntoView = function () {};
  document.body.innerHTML = '<form><label>Issue status<select required><option value="">Choose status</option><option value="reported">Reported</option><option value="blocked" disabled>Unavailable</option><option value="resolved">Resolved</option></select></label><button type="button" id="outside">Outside</button></form>';
  select = document.querySelector('select')!;
  control = selectMenu(select, '');
  await flush();
});
afterEach(() => { control?.destroy(); dom.happyDOM.abort(); });

describe('enhanced select', () => {
  test('has an accessible name and selection, opens and chooses via keyboard while skipping disabled options', () => {
    expect(trigger().getAttribute('aria-label')).toBe('Issue status');
    let value = ''; let changes = 0;
    select.addEventListener('change', () => { value = select.value; changes++; });
    key('ArrowDown'); key('ArrowDown'); key('ArrowDown'); key('Enter');
    expect(value).toBe('resolved');
    expect(changes).toBe(1);
    expect(trigger().textContent).toBe('Resolved');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger());
  });
  test('typeahead, Home/End and Escape do not change the value until committed', () => {
    key('r');
    expect(trigger().getAttribute('aria-activedescendant')).toEndWith('-1');
    key('End');
    expect(trigger().getAttribute('aria-activedescendant')).toEndWith('-3');
    key('Home');
    expect(trigger().getAttribute('aria-activedescendant')).toEndWith('-0');
    key('Escape');
    expect(select.value).toBe('');
    expect(trigger().hasAttribute('aria-activedescendant')).toBe(false);
  });
  test('mouse selection fires change and outside interaction closes without selecting', () => {
    trigger().click();
    (document.querySelectorAll('.select-option')[1] as HTMLElement).click();
    expect(select.value).toBe('reported');
    trigger().click();
    document.querySelector('#outside')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(select.value).toBe('reported');
  });
  test('required validation is visible, focused and clears after choosing', () => {
    expect(select.checkValidity()).toBe(false);
    expect(trigger().getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(trigger());
    expect((document.querySelector('.select-validation') as HTMLElement).hidden).toBe(false);
    trigger().click(); key('End'); key('Enter');
    expect(select.checkValidity()).toBe(true);
    expect(trigger().hasAttribute('aria-invalid')).toBe(false);
    expect((document.querySelector('.select-validation') as HTMLElement).hidden).toBe(true);
  });
  test('reactive values, option updates and disabled state synchronize', async () => {
    select.value = 'reported'; control?.update(); await flush();
    expect(trigger().textContent).toBe('Reported');
    const option = document.createElement('option'); option.value = 'assigned'; option.textContent = 'Assigned'; select.append(option);
    select.disabled = true; await flush();
    expect(document.querySelectorAll('.select-option').length).toBe(5);
    expect(trigger().disabled).toBe(true);
  });
  test('form reset updates the displayed selection; teardown removes popup nodes', async () => {
    select.value = 'resolved'; control?.update(); await flush();
    select.form!.reset(); await flush();
    expect(trigger().textContent).toBe('Choose status');
    control?.destroy(); control = undefined;
    expect(document.querySelector('.select-menu')).toBeNull();
    expect(document.querySelector('.select-trigger')).toBeNull();
  });
});
