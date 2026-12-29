/** Wording for the paywall, kept free of React Native so it can be checked on its own. */
export type PlanKind = 'annual' | 'monthly';

export interface PlanOffer {
  id: string;
  kind: PlanKind;
  /** price exactly as the store formats it, e.g. "$29.99" */
  price: string;
  /** what a yearly plan works out to each month, when the store can say */
  perMonth: string | null;
  /** free days/weeks/months before the first charge, or null */
  trial: { value: number; unit: string } | null;
}

const each = (k: PlanKind) => (k === 'annual' ? 'year' : 'month');

/** "7-day", "1-month" … or null when there is no usable trial. */
export function trialName(t: PlanOffer['trial']): string | null {
  const unit = t?.unit.toLowerCase();
  if (!t || !(t.value > 0) || !unit || !['day', 'week', 'month', 'year'].includes(unit)) return null;
  return unit === 'week' ? `${t.value * 7}-day` : `${t.value}-${unit}`;
}

export function buyLabel(p: PlanOffer): string {
  const t = trialName(p.trial);
  return t ? `Start ${t} free trial` : `Subscribe for ${p.price} a ${each(p.kind)}`;
}

/** What the person is agreeing to, in full, next to the button. */
export function terms(p: PlanOffer, store: string): string {
  const t = trialName(p.trial);
  const start = t ? `Free for the ${t} trial, then ${p.price} every ${each(p.kind)}.` : `${p.price} every ${each(p.kind)}.`;
  return `${start} Renews automatically until you cancel. Cancel any time in ${store}.`;
}
