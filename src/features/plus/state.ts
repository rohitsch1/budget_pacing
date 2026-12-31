/**
 * Who has Daysure Plus. Billing (billing.ts) writes here; screens read it with `usePlus` or `requirePlus`.
 * - early: no billing key in this build, so everything is free
 * - checking: billing is on but the store hasn't answered yet; nothing is locked, so a payer is never shut out
 */
import { router } from 'expo-router';
import { useSyncExternalStore } from 'react';

import type { PlanOffer } from './logic';

export interface PlusState {
  status: 'early' | 'checking' | 'free' | 'plus';
  /** ISO date-time the current period ends, when known */
  until: string | null;
  renews: boolean;
  /** in a free trial */
  trial: boolean;
  /** the store couldn't take the last payment */
  billingIssue: boolean;
  manageUrl: string | null;
  offers: PlanOffer[] | null;
  offersFailed: boolean;
}

let state: PlusState = { status: 'early', until: null, renews: false, trial: false, billingIssue: false, manageUrl: null, offers: null, offersFailed: false };
const listeners = new Set<() => void>();

export function setPlus(patch: Partial<PlusState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const getPlus = () => state;
export const onPlusChange = subscribe;

export function usePlus(): PlusState & { unlocked: boolean } {
  const s = useSyncExternalStore(subscribe, () => state, () => state);
  return { ...s, unlocked: s.status !== 'free' };
}

/** True when the feature can go ahead; otherwise opens the paywall. */
export function requirePlus(): boolean {
  if (state.status !== 'free') return true;
  router.push('/paywall');
  return false;
}
