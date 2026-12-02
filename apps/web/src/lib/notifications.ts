import { writable } from 'svelte/store';
export const notifications = writable<{ id: number; title: string; message: string }[]>([]);
let nextId = 0;
export function notify(title: string, message = '') {
  notifications.update(items => [...items.slice(-2), { id: ++nextId, title, message }]);
}
export function dismissNotification(id: number) {
  notifications.update(items => items.filter(item => item.id !== id));
}
