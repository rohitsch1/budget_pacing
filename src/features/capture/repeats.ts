/** Spends the user makes again and again, offered as one-tap shortcuts on Add expense. */
import { addDays, entryDate, type ISODate } from '@/domain/budget';
import type { CurrencyCode, Entry } from '@/domain/types';

export interface Repeat {
  key: string;
  label: string;
  amount: number;
  category: string;
  payee?: string;
  note?: string;
  method?: string;
}

const nameOf = (e: Entry) => (e.payee || e.note || e.category).trim();

/** Same thing, category and amount at least twice in the last 45 days. Most often first, then most recent. */
export function repeatSpends(entries: Entry[], today: ISODate, currency: CurrencyCode, max = 4): Repeat[] {
  const from = addDays(today, -45);
  const seen = new Map<string, { n: number; last: string; e: Entry }>();
  for (const e of entries) {
    if (e.kind !== 'expense' || !e.countsToBudget || e.currency !== currency || entryDate(e) < from) continue;
    const key = `${nameOf(e).toLowerCase()}|${e.category}|${e.amount}`;
    const x = seen.get(key);
    if (!x) seen.set(key, { n: 1, last: e.at, e });
    else {
      x.n++;
      if (e.at > x.last) Object.assign(x, { last: e.at, e });
    }
  }
  return [...seen.entries()]
    .filter(([, x]) => x.n > 1)
    .sort(([, a], [, b]) => b.n - a.n || (a.last < b.last ? 1 : -1))
    .slice(0, max)
    .map(([key, { e }]) => ({ key, label: nameOf(e), amount: e.amount, category: e.category, payee: e.payee, note: e.note, method: e.method }));
}

/** The category used last time for this payee, so it doesn't have to be picked again. */
export function usualCategory(entries: Entry[], payee: string): string | null {
  const k = payee.trim().toLowerCase();
  if (k.length < 3) return null;
  let best: Entry | null = null;
  for (const e of entries) if (e.kind === 'expense' && e.payee?.trim().toLowerCase() === k && (!best || e.at > best.at)) best = e;
  return best?.category ?? null;
}
