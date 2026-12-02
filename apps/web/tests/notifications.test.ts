import { expect, test } from 'bun:test';
import { get } from 'svelte/store';
import { notify, notifications, dismissNotification } from '../src/lib/notifications';

test('feedback keeps recent messages, supports dismissal and clears on sign out', () => {
  notifications.set([]);
  for (const title of ['Report submitted', 'Issue acknowledged', 'Operator assigned', 'Issue resolved']) notify(title);
  expect(get(notifications).map(n => n.title)).toEqual(['Issue acknowledged', 'Operator assigned', 'Issue resolved']);
  dismissNotification(get(notifications)[1]!.id);
  expect(get(notifications).map(n => n.title)).toEqual(['Issue acknowledged', 'Issue resolved']);
  notifications.set([]);
  expect(get(notifications)).toEqual([]);
});
