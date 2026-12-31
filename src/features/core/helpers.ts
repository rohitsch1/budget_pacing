/**
 * Core-area helpers (Today, Activity, Plan, Insights). Pure functions over the store data.
 */
import {
  activeEmis,
  addDays,
  cents,
  cycleOf,
  dayPlan,
  daysBetweenInclusive,
  entryDate,
  limitOn,
  incomeOnly,
  isWorkDay,
  clock,
  dateRange,
  dayMonth,
  nextDue,
  parseISODate,
  planTotals,
  spendEffect,
  toISODate,
  type Cycle,
  type DayPlan,
  type ISODate,
} from '@/domain/budget';
import type { Entry, Profile } from '@/domain/types';
import { catStyle as tokenCatStyle } from '@/theme/tokens';

export type OnboardingEditStep =
  | 'pay'
  | 'income'
  | 'bills'
  | 'emi'
  | 'routine'
  | 'week'
  | 'savings'
  | 'start'
  | 'reminders'
  | 'country';

/** Route object for editing one part of the plan via the onboarding screen in edit mode. */
export function editRoute(step: OnboardingEditStep) {
  return { pathname: `/onboarding/${step}` as const, params: { edit: '1' } };
}

/** Colours + icon for any category (built-in, custom or 'Income'). */
export function catStyle(category: string) {
  return tokenCatStyle(category);
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function greeting(d = new Date()): string {
  const h = d.getHours();
  if (h < 5) return 'Evening';
  if (h < 12) return 'Morning';
  if (h < 17) return 'Afternoon';
  return 'Evening';
}

/** "11:40 am" from the entry's local ISO date-time. */
export function timeOf(e: Entry): string {
  const t = e.at.slice(11, 16);
  return clock(t);
}

export function entryTitle(e: Entry): string {
  if (e.kind === 'refund') return `Refund${e.payee ? ` · ${e.payee}` : ''}`;
  if (e.kind === 'payback') return `Paid back${e.payee ? ` · ${e.payee}` : ''}`;
  return e.payee || e.note || e.category || 'Expense';
}

function sourceLabel(e: Entry): string {
  if (e.source === 'screenshot' || e.source === 'share') return e.app ? `${e.app} screenshot` : 'screenshot';
  return e.method || '';
}

/** "Food · 11:40 · GPay screenshot" (category optional) */
export function entryMeta(e: Entry, withCategory = true): string {
  if (e.kind !== 'expense' && e.countsToBudget) return [timeOf(e), 'Added back to budget'].filter(Boolean).join(' · ');
  const parts = [withCategory && entryTitle(e) !== e.category ? e.category : '', timeOf(e), sourceLabel(e)];
  return parts.filter(Boolean).join(' · ');
}

export function isMoneyIn(e: Entry): boolean {
  return e.kind !== 'expense';
}

export function shortDay(s: ISODate): string {
  const d = parseISODate(s);
  return dayMonth(d);
}

/** "18 Nov and 25 Nov" / "Nov 18 and Nov 25" */
export function joinDates(dates: ISODate[]): string {
  if (!dates.length) return '';
  const ds = dates.map(parseISODate);
  const parts = ds.map((d) => dayMonth(d));
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/** Where counting starts for this cycle (cycle start or the "where you stand" date). */
export function countFrom(p: Profile, plan: DayPlan): ISODate {
  const s = p.start;
  if (s && s.date >= plan.cycle.start && s.date <= plan.cycle.end && s.date <= plan.date) return s.date;
  return plan.cycle.start;
}

// ---------- bills ----------
export interface DueItem {
  id: string;
  name: string;
  amount: number;
  date: ISODate;
  kind: 'bill' | 'emi';
  monthsLeft?: number | null;
}

/** Bills + EMIs due in the cycle that contains `date`, split into upcoming (>= date) and passed. */
export function billsInCycle(p: Profile, plan: DayPlan) {
  const all: DueItem[] = [];
  const add = (x: { id: string; name: string; amount: number; dueDay: number; monthsLeft?: number | null; endDate?: string | null }, kind: DueItem['kind']) => {
    // every due date inside this cycle (a cycle around the end of February can hold two)
    for (let d = nextDue(x.dueDay, plan.cycle.start); d <= plan.cycle.end; d = nextDue(x.dueDay, addDays(d, 1))) {
      if (x.endDate && d > x.endDate.slice(0, 10)) break;
      all.push({ id: x.id, name: x.name, amount: Number(x.amount) || 0, date: d, kind, monthsLeft: x.monthsLeft });
    }
  };
  p.bills.forEach((b) => add(b, 'bill'));
  activeEmis(p, plan.date).forEach((b) => add(b, 'emi'));
  all.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const upcoming = all.filter((x) => x.date >= plan.date);
  const passed = all.filter((x) => x.date < plan.date);
  return { upcoming, passed, totalUpcoming: upcoming.reduce((a, x) => a + x.amount, 0) };
}

// ---------- per-day results ----------
export function entriesOn(entries: Entry[], date: ISODate) {
  return entries.filter((e) => entryDate(e) === date);
}

export function cycleSummary(plan: DayPlan) {
  const spent = cents(plan.spentBefore + plan.spentToday);
  const left = cents(plan.flexibleTotal - spent);
  const dayIndex = daysBetweenInclusive(plan.cycle.start, plan.date);
  const fraction = plan.flexibleTotal > 0 ? spent / plan.flexibleTotal : 0;
  return { spent, left, dayIndex, fraction };
}

/**
 * The "new plan" after overspending today: tomorrow's limits now vs what they would have been
 * if today had ended exactly at the limit.
 */
export function overPlan(p: Profile, entries: Entry[], plan: DayPlan) {
  const tomorrow = addDays(plan.date, 1);
  if (tomorrow > plan.cycle.end || plan.left >= 0) return null;
  const over = -plan.left;
  const t = dayPlan(p, entries, tomorrow);
  const pool = Math.max(0, t.remaining - t.extrasReserved);
  // what tomorrow would have been had today ended exactly on its limit
  const was = dayPlan(p, [{ id: 'even', kind: 'payback', amount: over, currency: p.currency, category: 'Income', source: 'manual', at: plan.date, createdAt: '', countsToBudget: true }, ...entries], tomorrow);
  const poolWas = Math.max(0, was.remaining - was.extrasReserved);
  const now = (d: ISODate) => Math.round(limitOn(p, t, d, pool));
  const before = (d: ISODate) => Math.round(limitOn(p, was, d, poolWas));
  const tomorrowWork = isWorkDay(p, tomorrow);
  // next day of the other kind
  let other: ISODate | null = null;
  for (let d = addDays(tomorrow, 1); d <= plan.cycle.end; d = addDays(d, 1)) {
    if (isWorkDay(p, d) !== tomorrowWork) {
      other = d;
      break;
    }
  }
  return {
    over,
    daysLeft: t.daysLeft,
    tomorrow,
    tomorrowNow: t.limit,
    tomorrowWas: was.limit,
    other,
    otherIsWork: !tomorrowWork,
    otherNow: other ? now(other) : 0,
    otherWas: other ? before(other) : 0,
    lessPerWorkDay: was.perWorkDay - t.perWorkDay,
  };
}

// ---------- insights ----------
/** Daily limits for the cycle as originally planned (no spending), from the counting start. */
export function plannedDailyLimits(p: Profile, plan: DayPlan, entries: Entry[] = []): Map<ISODate, number> {
  const from = countFrom(p, plan);
  const base = dayPlan(p, incomeOnly(plan, entries, from), from);
  const out = new Map<ISODate, number>();
  for (let d = from; d <= plan.cycle.end; d = addDays(d, 1)) {
    out.set(d, limitOn(p, base, d));
  }
  return out;
}

export function spentByDay(entries: Entry[], from: ISODate, to: ISODate): Map<ISODate, number> {
  const m = new Map<ISODate, number>();
  for (const e of entries) {
    const d = entryDate(e);
    if (d < from || d > to) continue;
    m.set(d, cents((m.get(d) ?? 0) + spendEffect(e)));
  }
  return m;
}

/** True when there is no income in the plan yet (nothing to budget from). */
export function planTotalsEmpty(p: Profile): boolean {
  return !p.incomes.some((x) => Number(x.amount) > 0) && !(p.start && p.start.flexibleLeft > 0);
}

// ---------- early warning ----------
export interface LowMoney {
  reason: 'plan' | 'cycle' | 'pace' | 'waiting';
  title: string;
  /** average left per day until payday (0 when nothing is left) */
  perDay: number;
  daysLeft: number;
}

/**
 * Calm early warning when money could run short before payday:
 * - the plan itself doesn't add up (bills + EMIs + savings + goals exceed income),
 * - the cycle's flexible money is already used up, or
 * - an office day's share has fallen below half of what it was at the start of the cycle.
 */
export function lowMoney(p: Profile, entries: Entry[], plan: DayPlan): LowMoney | null {
  if (planTotalsEmpty(p)) return null;
  const left = cents(plan.flexibleTotal - plan.spentBefore - plan.spentToday);
  const perDay = plan.daysLeft > 0 ? Math.max(0, Math.round(left / plan.daysLeft)) : 0;
  const base = { perDay, daysLeft: plan.daysLeft };
  if (plan.received !== null) {
    if (left < 0) return { ...base, reason: 'waiting', title: plan.received > 0 ? 'Not enough has come in yet' : 'Waiting for money to come in' };
    return null; // later payments lift the number, so an early low share is normal
  }
  if (planTotals(p, plan.date).flexible < 0) {
    return { ...base, reason: 'plan', title: 'Your bills, loans, savings and goals add up to more than your income' };
  }
  if (left < 0) return { ...base, reason: 'cycle', title: 'This cycle’s spending money has run out' };
  const startShare = dayPlan(p, [], countFrom(p, plan)).perWorkDay;
  if (startShare > 0 && plan.perWorkDay < startShare * 0.5) {
    return { ...base, reason: 'pace', title: 'Money could run short before payday' };
  }
  return null;
}

// ---------- cycles with data ----------
/** The current cycle plus every earlier cycle that has at least one entry, newest first. */
export function cyclesWithEntries(p: Profile, entries: Entry[], today: ISODate): Cycle[] {
  const current = cycleOf(p, today);
  const out: Cycle[] = [current];
  let earliest: ISODate | null = null;
  for (const e of entries) {
    const d = entryDate(e);
    if (!earliest || d < earliest) earliest = d;
  }
  let c = current;
  let guard = 0;
  while (earliest && earliest < c.start && guard++ < 400) {
    c = cycleOf(p, addDays(c.start, -1));
    const { start, end } = c;
    if (entries.some((e) => {
      const d = entryDate(e);
      return d >= start && d <= end;
    })) out.push(c);
  }
  return out;
}

/** "1–30 Nov", "28 Oct – 3 Nov" */
export function cycleLabel(c: Cycle): string {
  return dateRange(c.start, c.end);
}

// ---------- gaps and backups ----------
/** Days since the last entry, when that is long enough (3+) to need catching up. 0 = no gap. */
/** `ack`: a day the user said there was nothing to add, which counts like an entry. */
export function daysAway(entries: Entry[], today: ISODate, ack?: string | null): number {
  if (!entries.length) return 0;
  let last = ack && ack <= today ? ack : '';
  for (const e of entries) if (entryDate(e) > last && entryDate(e) <= today) last = entryDate(e);
  const gap = last ? daysBetweenInclusive(last, today) - 1 : 0;
  return gap >= 3 ? gap : 0;
}

export interface BackupMark {
  /** ISO date-time the file was made */
  at: string;
  /** entries it holds */
  entries: number;
}

/** "Today", "3 days ago", "Never": how fresh the last saved backup is, and whether to ask for a new one. */
export function backupStatus(b: BackupMark | null, entryCount: number, today: ISODate) {
  const days = b ? Math.max(0, daysBetweenInclusive(toISODate(new Date(b.at)), today) - 1) : null;
  const fresh = b ? Math.max(0, entryCount - b.entries) : entryCount;
  const when = days === null ? 'never' : days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
  return { when, days, since: fresh, due: fresh >= 10 && (days === null || days >= 14) };
}
