/**
 * App state: profile + entries + onboarding draft, persisted on-device with expo-sqlite/kv-store.
 * Tiny external store (no extra deps). Use `useStore(selector)` in components and `actions.*` to mutate.
 */
import { useSyncExternalStore } from 'react';
import { getLocales } from 'expo-localization';
import Storage from 'expo-sqlite/kv-store';

import { planOnReceived, setMonthFirst, todayISO, toISODate, withJoinStart, withEntryPatch, withoutEntry } from '@/domain/budget';
import { currencyForCountry, SYMBOL } from '@/domain/money';
import { COUNTRIES } from '@/features/onboarding/logic';
import { cleanEntries, cleanPending, cleanProfile } from '@/domain/sanitize';
import type { BackupMark } from '@/features/core/helpers';
import type { CurrencyCode, Entry, PendingImport, Profile } from '@/domain/types';

export interface AppState {
  onboarded: boolean;
  profile: Profile;
  entries: Entry[];
  pending: PendingImport[];
  /** ids of the share-flow how-to already seen */
  seenShareHowTo: boolean;
  /** the last backup the user says they saved */
  backup: BackupMark | null;
  /** date the backup nudge on Today was put off */
  backupLater: string | null;
}

export const DEFAULT_PROFILE: Profile = {
  name: '',
  region: 'IN',
  country: 'India',
  currency: 'INR',
  payday: 1,
  workDays: [1, 2, 3, 4, 5],
  incomes: [],
  irregularIncome: false,
  bills: [],
  emis: [],
  routineMonthly: 0,
  routineItems: [],
  savingsMonthly: 0,
  weekendWeight: 1.6,
  dayExtras: [],
  start: null,
  payFrequency: 'monthly',
  payAnchor: null,
  savedSoFar: 0,
  debts: [],
  goals: [],
  customCategories: [],
  overAckDate: null,
  reminders: { morning: true, morningAt: '08:30', evening: true, eveningAt: '21:00', quietWeekends: false },
};

const KEY = 'pace.state.v1';
/** A copy of saved data that could not be read, kept so it is never overwritten. */
const RESCUE_KEY = 'pace.state.unreadable';

/** Start from the phone's own country; the user confirms it during sign-up. */
function firstProfile(): Profile {
  try {
    const { regionCode, currencyCode } = getLocales()[0];
    const c = COUNTRIES.find((x) => x.code === regionCode);
    if (c) return { ...DEFAULT_PROFILE, country: c.name, region: c.region, currency: currencyForCountry(c.name) };
    const cur = currencyCode as CurrencyCode;
    return { ...DEFAULT_PROFILE, country: 'Somewhere else', region: 'OTHER', currency: cur in SYMBOL ? cur : 'USD' };
  } catch {
    return DEFAULT_PROFILE;
  }
}

function initial(): AppState {
  return { onboarded: false, profile: firstProfile(), entries: [], pending: [], seenShareHowTo: false, backup: null, backupLater: null };
}

/** Fill defaults and upgrade older saved data. Also used when restoring a backup. */
export function migrate(parsed: Partial<AppState>): AppState {
  const profile = cleanProfile(parsed.profile, DEFAULT_PROFILE);
  // EMIs saved with a fixed "months left" get a real end date so they stop counting when paid off.
  profile.emis = (profile.emis ?? []).map((e) => {
    if (e.endDate || !e.monthsLeft) return e;
    const d = new Date();
    d.setMonth(d.getMonth() + e.monthsLeft - 1);
    return { ...e, endDate: toISODate(d) };
  });
  const mark = parsed.backup;
  return {
    onboarded: parsed.onboarded === true,
    seenShareHowTo: parsed.seenShareHowTo === true,
    profile,
    entries: cleanEntries(parsed.entries, profile.currency),
    pending: cleanPending(parsed.pending),
    backup: mark && typeof mark.at === 'string' && Number.isFinite(Date.parse(mark.at)) && typeof mark.entries === 'number' ? { at: mark.at, entries: mark.entries } : null,
    backupLater: typeof parsed.backupLater === 'string' ? parsed.backupLater : null,
  };
}

export type StorageProblem = 'unreadable' | 'unsaved' | null;
let problem: StorageProblem = null;

function load(): AppState {
  let raw: string | null = null;
  try {
    raw = Storage.getItemSync(KEY);
    if (!raw) return initial();
    return migrate(JSON.parse(raw) as Partial<AppState>);
  } catch {
    problem = 'unreadable';
    // Put the damaged copy aside before anything can overwrite it.
    try {
      if (raw) Storage.setItemSync(RESCUE_KEY, raw);
    } catch {
      // nothing more we can do; the user is told below
    }
    return initial();
  }
}

let state: AppState = load();
setMonthFirst(state.profile.region === 'US');
const listeners = new Set<() => void>();

function persist() {
  setMonthFirst(state.profile.region === 'US');
  try {
    Storage.setItemSync(KEY, JSON.stringify(state));
    if (problem === 'unsaved') problem = null;
  } catch {
    problem = 'unsaved'; // the root layout tells the user
  }
}

export function storageProblem(): StorageProblem {
  return problem;
}
export function clearStorageProblem() {
  problem = null;
}

function set(next: Partial<AppState> | ((s: AppState) => Partial<AppState>)) {
  const patch = typeof next === 'function' ? next(state) : next;
  state = { ...state, ...patch };
  persist();
  listeners.forEach((l) => l());
}

export function getState(): AppState {
  return state;
}

/** Subscribe to any state change (outside React). Returns unsubscribe. */
export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useStore<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => selector(state),
    () => selector(state),
  );
}

export function newId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export const actions = {
  updateProfile(patch: Partial<Profile>) {
    set((s) => ({ profile: { ...s.profile, ...patch } }));
  },
  setPlanOnReceived(on: boolean) {
    set((s) => planOnReceived(s.profile, s.entries, on, todayISO()));
  },
  completeOnboarding() {
    set((s) => ({ onboarded: true, profile: withJoinStart(s.profile) }));
  },
  addEntry(e: Omit<Entry, 'id' | 'createdAt'> & { id?: string }): Entry {
    const entry: Entry = { ...e, id: e.id ?? newId('e'), createdAt: new Date().toISOString() } as Entry;
    set((s) => ({ entries: [entry, ...s.entries] }));
    return entry;
  },
  updateEntry(id: string, patch: Partial<Entry>) {
    set((s) => ({ entries: withEntryPatch(s.entries, id, patch) }));
  },
  deleteEntry(id: string) {
    set((s) => ({ entries: withoutEntry(s.entries, id) }));
  },
  /** Put deleted entries back (Undo). */
  putBack(list: Entry[]) {
    set((s) => ({ entries: [...list.filter((x) => !s.entries.some((e) => e.id === x.id)), ...s.entries] }));
  },
  addPending(p: Omit<PendingImport, 'id' | 'createdAt'>): PendingImport {
    const item: PendingImport = { ...p, id: newId('p'), createdAt: new Date().toISOString() };
    set((s) => ({ pending: [item, ...s.pending] }));
    return item;
  },
  removePending(id: string) {
    set((s) => ({ pending: s.pending.filter((x) => x.id !== id) }));
  },
  /** Rename or merge a category on every entry, in one save. */
  moveCategory(from: string, to: string) {
    set((s) => ({ entries: s.entries.map((x) => (x.category === from ? { ...x, category: to } : x)) }));
  },
  markBackup(backup: BackupMark) {
    set({ backup, backupLater: null });
  },
  putOffBackup(date: string) {
    set({ backupLater: date });
  },
  markShareHowToSeen() {
    set({ seenShareHowTo: true });
  },
  /** Replace everything with a restored backup (already parsed JSON). Throws if it isn't a Daysure backup. */
  restore(data: unknown) {
    const d = data as Partial<AppState> & { app?: string };
    if (!d || typeof d !== 'object' || !d.profile || !Array.isArray(d.entries)) throw new Error('Not a Daysure backup file');
    state = migrate(d);
    persist();
    listeners.forEach((l) => l());
  },
  /** Wipe everything */
  reset() {
    state = initial();
    persist();
    listeners.forEach((l) => l());
  },
};
