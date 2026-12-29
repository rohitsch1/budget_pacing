/**
 * Today's date as live state. Screens that show "today" must use this: the app can stay open overnight,
 * and without it the number on screen would still be yesterday's.
 */
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { todayISO, type ISODate } from '@/domain/budget';

let current: ISODate = todayISO();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;

function check() {
  const now = todayISO();
  if (now !== current) {
    current = now;
    listeners.forEach((l) => l());
  }
}

function arm() {
  if (timer) clearTimeout(timer);
  const next = new Date();
  next.setHours(24, 0, 1, 0);
  timer = setTimeout(() => {
    check();
    arm();
  }, next.getTime() - Date.now());
}

arm();
AppState.addEventListener('change', (s) => {
  if (s !== 'active') return;
  check();
  arm();
});

export function useToday(): ISODate {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
    () => current,
  );
}
