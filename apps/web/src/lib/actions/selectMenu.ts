import { tick } from 'svelte';

let nextId = 0;

/** Enhance the native select while keeping its binding, form validation and reset behavior. */
export function selectMenu(select: HTMLSelectElement, _value: unknown) {
  if (!('showPopover' in HTMLElement.prototype)) return;
  const id = `select-menu-${++nextId}`;
  const originalTabIndex = select.getAttribute('tabindex');
  const originalAriaHidden = select.getAttribute('aria-hidden');
  const trigger = document.createElement('button');
  const valueLabel = document.createElement('span');
  valueLabel.className = 'select-trigger-value';
  trigger.append(valueLabel);
  const menu = document.createElement('div');
  const validation = document.createElement('span');
  validation.id = `${id}-error`;
  validation.className = 'select-validation';
  validation.hidden = true;
  trigger.type = 'button';
  trigger.className = 'select-trigger';
  trigger.setAttribute('role', 'combobox');
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-controls', id);
  menu.id = id;
  menu.className = 'select-menu';
  menu.setAttribute('role', 'listbox');
  menu.setAttribute('popover', 'manual');
  select.classList.add('select-native');
  select.tabIndex = -1;
  select.setAttribute('aria-hidden', 'true');
  // Keep the popup in its dialog's DOM subtree, but in the top layer so panels cannot clip it.
  select.after(trigger, menu, validation);
  let open = false;
  let active = -1;
  let search = '';
  let searchedAt = 0;
  const options = () => Array.from(select.options);
  const enabled = () => options().map((o, i) => !o.disabled && !o.hidden ? i : -1).filter(i => i >= 0);
  const label = () => select.getAttribute('aria-label') || Array.from(select.labels ?? []).map(l =>
    Array.from(l.childNodes).filter(n => n !== select && n !== trigger && n !== menu && n !== validation && !(n instanceof SVGElement)).map(n => n.textContent ?? '').join(' ').trim()
  ).join(' ') || 'Choose an option';
  function position() {
    const rect = trigger.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    const up = below < 220 && above > below;
    menu.style.width = `${Math.min(Math.max(rect.width, 180), window.innerWidth - 24)}px`;
    menu.style.maxHeight = `${Math.max(80, Math.min(280, up ? above : below))}px`;
    menu.style.left = `${Math.max(12, Math.min(rect.left, window.innerWidth - menu.offsetWidth - 12))}px`;
    menu.style.top = `${up ? Math.max(12, rect.top - menu.offsetHeight - 6) : rect.bottom + 6}px`;
  }
  function highlight() {
    Array.from(menu.children).forEach((el, i) => {
      el.classList.toggle('is-active', i === active);
      el.setAttribute('aria-selected', String(i === select.selectedIndex));
    });
    if (open && active >= 0) {
      trigger.setAttribute('aria-activedescendant', `${id}-${active}`);
      menu.children[active]?.scrollIntoView({ block: 'nearest' });
    } else trigger.removeAttribute('aria-activedescendant');
  }
  function sync() {
    if (!select.isConnected) return;
    valueLabel.textContent = select.options[select.selectedIndex]?.textContent || 'Choose an option';
    trigger.disabled = select.disabled;
    trigger.setAttribute('aria-label', label());
    trigger.setAttribute('aria-required', String(select.required));
    trigger.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', label());
    menu.replaceChildren(...options().map((option, i) => {
      const item = document.createElement('div');
      item.id = `${id}-${i}`;
      item.className = 'select-option';
      item.setAttribute('role', 'option');
      item.setAttribute('aria-disabled', String(option.disabled));
      item.hidden = option.hidden;
      item.textContent = option.textContent;
      item.addEventListener('pointermove', () => { if (!option.disabled) { active = i; highlight(); } });
      item.addEventListener('pointerdown', e => e.preventDefault());
      item.addEventListener('click', e => { e.preventDefault(); if (!option.disabled) choose(i); });
      return item;
    }));
    highlight();
    if (open) position();
  }
  function close() {
    if (!open) return;
    open = false;
    menu.hidePopover();
    trigger.setAttribute('aria-expanded', 'false');
    trigger.removeAttribute('aria-activedescendant');
  }
  function show() {
    if (select.disabled || !options().length) return;
    open = true;
    active = select.selectedIndex >= 0 ? select.selectedIndex : enabled()[0] ?? -1;
    sync();
    menu.showPopover();
    position();
    highlight();
  }
  function choose(index: number) {
    if (!select.options[index] || select.options[index].disabled || select.options[index].hidden) return;
    select.selectedIndex = index;
    trigger.removeAttribute('aria-invalid');
    trigger.removeAttribute('aria-describedby');
    validation.hidden = true;
    close();
    select.dispatchEvent(new Event('change', { bubbles: true }));
    select.dispatchEvent(new Event('input', { bubbles: true }));
    sync();
    trigger.focus();
  }
  function keydown(e: KeyboardEvent) {
    if (e.key === 'Escape') { if (open) { e.preventDefault(); e.stopPropagation(); close(); } return; }
    if (e.key === 'Tab') { close(); return; }
    if (['Enter', ' ', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      if (!open) { show(); return; }
      if (e.key === 'Enter' || e.key === ' ') { if (active >= 0) choose(active); return; }
      const list = enabled();
      const current = list.indexOf(active);
      active = e.key === 'Home' ? list[0] ?? -1 : e.key === 'End' ? list.at(-1) ?? -1 : list[(current + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length] ?? -1;
      highlight();
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      if (!open) show();
      search = Date.now() - searchedAt > 700 ? e.key : search + e.key;
      searchedAt = Date.now();
      const found = options().findIndex(o => !o.disabled && !o.hidden && o.text.toLowerCase().startsWith(search.toLowerCase()));
      if (found >= 0) { active = found; highlight(); }
    }
  }
  const toggle = () => open ? close() : show();
  const outside = (e: Event) => { if (!trigger.contains(e.target as Node) && !menu.contains(e.target as Node)) close(); };
  const invalid = (e: Event) => { e.preventDefault(); validation.textContent = select.validationMessage; validation.hidden = false; trigger.setAttribute('aria-invalid', 'true'); trigger.setAttribute('aria-describedby', validation.id); trigger.focus(); };
  const focus = () => trigger.focus();
  const scroll = (e: Event) => { if (open && !menu.contains(e.target as Node)) position(); };
  const reset = () => { validation.hidden = true; trigger.removeAttribute('aria-invalid'); trigger.removeAttribute('aria-describedby'); close(); void tick().then(sync); };
  trigger.addEventListener('click', toggle);
  trigger.addEventListener('keydown', keydown);
  select.addEventListener('change', sync);
  select.addEventListener('invalid', invalid);
  select.addEventListener('focus', focus);
  select.form?.addEventListener('reset', reset);
  document.addEventListener('pointerdown', outside);
  document.addEventListener('focusin', outside);
  window.addEventListener('resize', close);
  document.addEventListener('scroll', scroll, true);
  const observer = new MutationObserver(sync);
  observer.observe(select, { childList: true, subtree: true, attributes: true, characterData: true });
  void tick().then(sync);
  return {
    update() { void tick().then(sync); },
    destroy() {
      observer.disconnect();
      close();
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      window.removeEventListener('resize', close);
      document.removeEventListener('scroll', scroll, true);
      select.form?.removeEventListener('reset', reset);
      select.removeEventListener('change', sync);
      select.removeEventListener('invalid', invalid);
      select.removeEventListener('focus', focus);
      trigger.remove(); menu.remove(); validation.remove();
      select.classList.remove('select-native');
      if (originalTabIndex === null) select.removeAttribute('tabindex'); else select.setAttribute('tabindex', originalTabIndex);
      if (originalAriaHidden === null) select.removeAttribute('aria-hidden'); else select.setAttribute('aria-hidden', originalAriaHidden);
    },
  };
}
