/**
 * "Already in my plan": bills and EMIs are taken out of the flexible budget up front, so paying them
 * must not count toward the daily limit a second time. This finds the planned item a payment matches.
 */
import { activeEmis } from '@/domain/budget';
import type { Profile } from '@/domain/types';

export interface PlannedMatch {
  id: string;
  name: string;
  amount: number;
  kind: 'bill' | 'emi' | 'goal';
  /** the payee (or the category) also points at this item, not just the amount */
  strong: boolean;
}

const words = (s: string) =>
  s
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);

function namesMatch(payee: string | null | undefined, name: string): boolean {
  // one or two letters ("a") would match almost anything
  if (!payee || payee.trim().length < 3) return false;
  const a = words(payee);
  const b = words(name);
  return a.some((w) => b.includes(w)) || (name.trim().length >= 3 && payee.toLowerCase().includes(name.trim().toLowerCase()));
}

/**
 * Bill / active EMI whose amount is within ±2% of `amount` (closest wins; a name match wins over amount-only).
 * In the Bills category a name match may differ more, because bills like electricity vary month to month.
 */
export function matchPlanned(p: Profile, amount: number, payee?: string | null, category?: string | null): PlannedMatch | null {
  if (!amount || amount <= 0) return null;
  const items: PlannedMatch[] = [
    ...p.bills.map((b) => ({ id: b.id, name: b.name, amount: Number(b.amount) || 0, kind: 'bill' as const, strong: false })),
    ...activeEmis(p).map((e) => ({ id: e.id, name: e.name, amount: Number(e.amount) || 0, kind: 'emi' as const, strong: false })),
    ...(p.goals ?? []).map((g) => ({ id: g.id, name: g.name, amount: Number(g.amount) || 0, kind: 'goal' as const, strong: false })),
  ];
  let best: PlannedMatch | null = null;
  let bestScore = Infinity;
  for (const it of items) {
    if (it.amount <= 0) continue;
    const diff = Math.abs(it.amount - amount) / it.amount;
    const strong = namesMatch(payee, it.name);
    if (diff > (strong && (category === 'Bills' || it.kind === 'goal') ? 0.5 : 0.02)) continue;
    const score = diff - (strong ? 1 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = { ...it, strong };
    }
  }
  return best;
}

/**
 * Should "Already in my plan" default to ON? The same amount is not enough on its own: $60 of clothes is not
 * the $60 phone bill, and hiding it would make today's number wrong. It also needs the payee or the Bills category.
 */
export function suggestPlanned(p: Profile, amount: number, payee: string | null | undefined, category: string | null | undefined): boolean {
  const m = matchPlanned(p, amount, payee, category);
  return !!m && (m.strong || (category === 'Bills' && m.kind !== 'goal'));
}

/** The line under the "Already in my plan" switch. */
export function plannedHint(p: Profile, match: PlannedMatch | null, on: boolean, category: string | null | undefined, item: string, amount: string): string | null {
  if (match && on) return `Matches your ${item} “${match.name}” (${amount}). Won't count toward today.`;
  if (match) return `Same amount as your ${item} “${match.name}”. If this is that payment, turn this on.`;
  if (!on && category === 'Bills' && p.bills.length) return 'Is this bill already in your plan? Then turn this on.';
  return null;
}
