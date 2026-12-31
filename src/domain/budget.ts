/**
 * Daysure budget engine — the "Smart Daily Spending Allowance".
 *
 * Flexible money for the cycle = income − bills − EMIs − routine − savings.
 * Each remaining day gets a share of what's left:
 *   1. Day-wise extras (e.g. Wednesday +₹200) for every remaining day are reserved first.
 *   2. The rest is split by weight: work day = 1, non-work ("weekend") day = weekendWeight (1.6).
 *   3. Today's limit = rest × weight(today) / Σweights + extra(today).
 * Overspending today simply lowers what's left, so tomorrow's limit adjusts automatically.
 *
 * Reference example (design sample data, Sun 15 Nov 2026, cycle Nov 1–30):
 *   ₹11,950 left over 16 days (5 weekend, 11 weekday), ₹400 reserved for 2 Wednesdays.
 *   ₹11,550 / (5×1.6 + 11) = ₹607.9 → weekday ₹608, weekend ₹973, Wednesday ₹808.
 */
import type { Emi, Entry, Goal, PayFrequency, Profile, Weekday } from './types';

// ---------- date helpers (local, yyyy-mm-dd) ----------
export type ISODate = string;

export function toISODate(d: Date): ISODate {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
export function parseISODate(s: ISODate): Date {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(s: ISODate, n: number): ISODate {
  const d = parseISODate(s);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}
export function daysBetweenInclusive(a: ISODate, b: ISODate): number {
  const ms = parseISODate(b).getTime() - parseISODate(a).getTime();
  return Math.round(ms / 86400000) + 1;
}
export function weekdayOf(s: ISODate): Weekday {
  return parseISODate(s).getDay() as Weekday;
}
function daysInMonth(y: number, m0: number): number {
  return new Date(y, m0 + 1, 0).getDate();
}
function clampDay(y: number, m0: number, day: number): Date {
  return new Date(y, m0, Math.min(day, daysInMonth(y, m0)));
}
export function todayISO(): ISODate {
  return toISODate(new Date());
}

// ---------- cycle ----------
export interface Cycle {
  start: ISODate;
  end: ISODate; // inclusive
  days: number;
}

export function cycleFor(date: ISODate, payday: number): Cycle {
  const d = parseISODate(date);
  let y = d.getFullYear();
  let m = d.getMonth();
  const thisPay = clampDay(y, m, payday);
  let start: Date;
  if (d >= thisPay) start = thisPay;
  else {
    m -= 1;
    if (m < 0) { m = 11; y -= 1; }
    start = clampDay(y, m, payday);
  }
  const nm = start.getMonth() + 1;
  const ny = start.getFullYear() + (nm > 11 ? 1 : 0);
  const next = clampDay(ny, nm % 12, payday);
  next.setDate(next.getDate() - 1);
  const s = toISODate(start);
  const e = toISODate(next);
  return { start: s, end: e, days: daysBetweenInclusive(s, e) };
}

const EVERY_DAYS: Partial<Record<PayFrequency, number>> = { weekly: 7, fortnightly: 14, fourweekly: 28 };

/** Are two paydays in a month far enough apart to budget between them? */
export function paydaysOk(a: number, b: number): boolean {
  const gap = Math.abs(a - b);
  return Math.min(gap, 30 - gap) >= 5;
}

/** Both paydays of someone paid twice a month, earliest first. A missing or too-close second one falls back to half a month away. */
export function twoPaydays(p: Pick<Profile, 'payday' | 'payday2'>): [number, number] {
  const a = p.payday || 1;
  const b = p.payday2 && paydaysOk(a, p.payday2) ? p.payday2 : a === 1 ? 15 : a > 15 ? a - 15 : a === 15 ? 31 : a + 15;
  return a < b ? [a, b] : [b, a];
}

/** Twice-a-month cycle: from one payday to the day before the other. */
function halfMonthCycle(date: ISODate, days: [number, number]): Cycle {
  const d = parseISODate(date);
  const starts = [-1, 0, 1].flatMap((k) => days.map((x) => toISODate(clampDay(d.getFullYear(), d.getMonth() + k, x))));
  const i = starts.findIndex((s) => s > date);
  const end = addDays(starts[i], -1);
  return { start: starts[i - 1], end, days: daysBetweenInclusive(starts[i - 1], end) };
}

/** Cycle for a profile: from one payday to the day before the next. */
export function cycleOf(p: Profile, date: ISODate = todayISO()): Cycle {
  const freq = p.payFrequency ?? 'monthly';
  if (freq === 'twicemonthly') return halfMonthCycle(date, twoPaydays(p));
  const len = EVERY_DAYS[freq];
  if (!len || !p.payAnchor) return cycleFor(date, p.payday || 1);
  const diff = daysBetweenInclusive(p.payAnchor, date) - 1; // days from anchor to date (may be negative)
  const k = Math.floor(diff / len);
  const start = addDays(p.payAnchor, k * len);
  const end = addDays(start, len - 1);
  return { start, end, days: len };
}

/** Next payday after `date` (the day after the current cycle ends). */
export function nextPayday(p: Profile, date: ISODate = todayISO()): ISODate {
  return addDays(cycleOf(p, date).end, 1);
}

// ---------- plan totals ----------
const sum = (xs: { amount: number }[]) => xs.reduce((a, x) => a + (Number(x.amount) || 0), 0);

/** Whole cents, so sums like 10.1 + 19.9 never leave a tiny remainder that reads as "over". */
export const cents = (n: number) => Math.round((Number(n) || 0) * 100) / 100 || 0;

/** EMIs with an instalment in (or after) the pay cycle that contains `date`. The same all cycle long. */
export function activeEmis(p: Profile, date: ISODate = todayISO()): Emi[] {
  const { start } = cycleOf(p, date);
  return p.emis.filter((e) => !e.endDate || e.endDate.slice(0, 10) >= start);
}

/** Whole months from `from` to `to` (at least 1). */
export function monthsUntil(from: ISODate, to: ISODate): number {
  const a = parseISODate(from);
  const b = parseISODate(to);
  const m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()) + (b.getDate() >= a.getDate() ? 1 : 0);
  return Math.max(1, m);
}

/** How many pay cycles have started since the cycle that contains `from`. */
function cyclesSince(p: Profile, from: ISODate, date: ISODate): number {
  const a = cycleOf(p, from);
  const b = cycleOf(p, date);
  const freq = p.payFrequency ?? 'monthly';
  if (EVERY_DAYS[freq] && p.payAnchor) return Math.round((daysBetweenInclusive(a.start, b.start) - 1) / b.days);
  const x = parseISODate(a.start);
  const y = parseISODate(b.start);
  const months = (y.getFullYear() - x.getFullYear()) * 12 + y.getMonth() - x.getMonth();
  if (freq !== 'twicemonthly') return months;
  const second = (d: Date) => (toISODate(d) === toISODate(clampDay(d.getFullYear(), d.getMonth(), twoPaydays(p)[1])) ? 1 : 0);
  return months * 2 + second(y) - second(x);
}

/**
 * Where a goal stands on `date`. The same amount is set aside every cycle, counted from the day the goal was added
 * or last changed (`asOf`), until it is full. `saved` is what earlier cycles (and the user) have put in so far.
 */
export function goalStatus(p: Profile, g: Goal, date: ISODate = todayISO()): { monthly: number; saved: number; ready: boolean } {
  const amount = Number(g.amount) || 0;
  const already = Number(g.saved) || 0;
  const need = Math.max(0, amount - already);
  const made = (g.asOf || g.createdAt || date).slice(0, 10);
  const from = made > date ? date : made;
  const freq = p.payFrequency ?? 'monthly';
  const perMonth = freq === 'twicemonthly' || (EVERY_DAYS[freq] && p.payAnchor) ? paysPerMonth(p) : 1; // one cycle's share → a month's
  const times = perMonth === 1 ? monthsUntil(from, g.targetDate) : Math.max(1, cyclesSince(p, from, g.targetDate) + 1);
  const full = Math.ceil((need / times) * perMonth - 1e-9);
  const share = full / perMonth;
  const before = Math.min(need, share * Math.max(0, cyclesSince(p, from, date)));
  const now = Math.min(share, need - before);
  return { monthly: Math.max(0, Math.ceil(now * perMonth - 1e-9)), saved: cents(already + before), ready: need - before < 0.005 || (g.targetDate <= date && need - before - now < 0.005) };
}

/** Monthly amount Daysure sets aside for a goal so it's ready by its target date. */
export function goalMonthly(p: Profile, g: Goal, date: ISODate = todayISO()): number {
  return goalStatus(p, g, date).monthly;
}

/** Months between today and an EMI end date, for "N months left" copy. null if unknown. */
export function emiMonthsLeft(e: Emi, date: ISODate = todayISO()): number | null {
  if (!e.endDate) return e.monthsLeft ?? null;
  if (e.endDate < date) return 0;
  return monthsUntil(date, e.endDate);
}

/** Monthly totals. Irregular income plans on a lower, typical month (irregularFactor, default 85%). */
export function planTotals(p: Profile, date: ISODate = todayISO()) {
  const incomeEntered = sum(p.incomes);
  // planning on money received needs no guess, so no buffer either
  const factor = p.irregularIncome && !(p.receivedFrom && date >= p.receivedFrom) ? (p.irregularFactor ?? 0.85) : 1;
  const income = factor === 1 ? incomeEntered : Math.round(incomeEntered * factor);
  const bills = sum(p.bills);
  const emis = sum(activeEmis(p, date));
  const routine = p.routineMonthly || 0;
  const savings = p.savingsMonthly || 0;
  const goals = (p.goals ?? []).reduce((a, g) => a + goalMonthly(p, g, date), 0);
  const flexible = cents(income - bills - emis - routine - savings - goals);
  return { income, incomeEntered, irregularBuffer: incomeEntered - income, bills, emis, routine, savings, goals, flexible };
}

/**
 * How many paychecks an average month holds: 1 for monthly pay, exactly 2 for twice a month, about 1.09 for
 * four-weekly, 2.17 for two-weekly and 4.35 for weekly.
 * People know their paycheck, not this, so two-weekly pay is never just "times two".
 */
export function paysPerMonth(p: Pick<Profile, 'payFrequency'>): number {
  const freq = p.payFrequency ?? 'monthly';
  const every = EVERY_DAYS[freq];
  return every ? 365 / (12 * every) : freq === 'twicemonthly' ? 2 : 1;
}

/** Flexible money for one cycle: the monthly figure, scaled to how often pay arrives. */
export function cycleFlexible(p: Profile, cycle: Cycle, date: ISODate = todayISO()): number {
  return perCycle(p, cycle, planTotals(p, date).flexible);
}

/** A monthly amount's share of one cycle. */
function perCycle(p: Profile, cycle: Cycle, monthly: number): number {
  const freq = p.payFrequency ?? 'monthly';
  if (freq === 'monthly') return monthly;
  if (freq === 'twicemonthly') return Math.round(monthly / 2); // both halves get the same, however long they are
  return Math.round((monthly * 12 * cycle.days) / 365);
}

/** Is this cycle planned only on money that has arrived? */
export function onReceived(p: Profile, cycle: Cycle): boolean {
  return !!p.receivedFrom && cycle.end >= p.receivedFrom;
}

/**
 * Switch between planning on money received and planning on the usual monthly figure. Pay that was logged is the
 * same money as the monthly figure, so it must count in one of the two only.
 */
export function planOnReceived(p: Profile, entries: Entry[], on: boolean, today: ISODate): { profile: Profile; entries: Entry[] } {
  if (on === !!p.receivedFrom) return { profile: p, entries };
  const from = p.receivedFrom ?? cycleOf(p, today).start;
  return {
    profile: { ...p, receivedFrom: on ? from : null },
    entries: entries.map((e) => (e.kind === 'income' && entryDate(e) >= from && e.countsToBudget !== on ? { ...e, countsToBudget: on } : e)),
  };
}

/** Income logged in the cycle up to and including `date`. */
export function receivedIn(entries: Entry[], cycle: Cycle, date: ISODate): number {
  return cents(entries.reduce((a, e) => (e.kind === 'income' && e.countsToBudget && entryDate(e) >= cycle.start && entryDate(e) <= date ? a + e.amount : a), 0));
}

/**
 * The entries a "before any spending" plan still needs: none, or the income when planning on money received.
 * That income is dated `from`, so such a plan shares out everything received up to plan.date.
 */
export function incomeOnly(plan: DayPlan, entries: Entry[], from: ISODate): Entry[] {
  if (plan.received === null) return [];
  return entries.filter((e) => e.kind === 'income' && entryDate(e) >= plan.cycle.start && entryDate(e) <= plan.date).map((e) => (entryDate(e) > from ? { ...e, at: `${from}T00:00:00` } : e));
}

// ---------- entries ----------
/** Signed effect of an entry on flexible money: spending is +, money back is −. */
export function spendEffect(e: Entry): number {
  if (!e.countsToBudget) return 0;
  switch (e.kind) {
    case 'expense': return e.amount;
    case 'refund':
    case 'payback':
    case 'income': return -e.amount;
  }
}

export function entryDate(e: Entry): ISODate {
  return e.at.slice(0, 10);
}

// ---------- the daily allowance ----------
export interface DayPlan {
  date: ISODate;
  cycle: Cycle;
  flexibleTotal: number; // plan flexible for the cycle (or start override)
  /** planning on money received: what has arrived this cycle (null = planning on the monthly figure) */
  received: number | null;
  /** planning on money received: bills, loans, routine, savings and goals to cover first */
  setAside: number;
  spentBefore: number; // net spent in cycle before today
  remaining: number; // flexible left at start of today
  daysLeft: number; // incl. today
  weekendDaysLeft: number;
  workDaysLeft: number;
  extrasReserved: number; // all extras for today..end
  /** 1, or less when there isn't enough left to cover every extra */
  extraShare: number;
  extraToday: number;
  extraTodayLabel: string | null;
  weightToday: number;
  sumWeights: number;
  perWorkDay: number;
  perWeekendDay: number;
  limit: number; // today's limit (rounded)
  spentToday: number; // net spent today
  left: number; // limit − spentToday (can be negative)
  status: 'ok' | 'tight' | 'over';
  /** future extras, for "₹400 set aside for 2 Wednesdays" copy */
  upcomingExtras: { date: ISODate; amount: number; label: string }[];
}

export function isWorkDay(p: Profile, d: ISODate): boolean {
  return p.workDays.includes(weekdayOf(d));
}

export function extrasFor(p: Profile, d: ISODate): { amount: number; label: string | null } {
  const wd = weekdayOf(d);
  const xs = p.dayExtras.filter((x) => x.weekday === wd);
  if (!xs.length) return { amount: 0, label: null };
  return { amount: sum(xs), label: xs.map((x) => x.label).join(' + ') };
}

export function dayPlan(p: Profile, entries: Entry[], date: ISODate = todayISO()): DayPlan {
  const cycle = cycleOf(p, date);
  const t = planTotals(p, date);
  const byReceived = onReceived(p, cycle);
  const received = byReceived ? receivedIn(entries, cycle, date) : null;
  let setAside = byReceived ? perCycle(p, cycle, cents(t.income - t.flexible)) : 0;
  const full = received === null ? perCycle(p, cycle, t.flexible) : cents(received - setAside);

  let base = full;
  let countFrom = cycle.start;
  let typedStart = false;
  if (p.start && p.start.date >= cycle.start && p.start.date <= cycle.end && p.start.date <= date) {
    // auto (joined mid-cycle): the remaining days' share of the *current* plan, so later plan edits still apply.
    const share = daysBetweenInclusive(p.start.date, cycle.end) / cycle.days;
    if (p.start.auto && received !== null) {
      setAside = Math.round(setAside * share); // the days before joining were paid for already
      base = cents(received - setAside);
    } else if (p.start.auto) {
      base = Math.round(full * share);
    } else {
      base = p.start.flexibleLeft + (p.start.loggedThen ?? 0);
      typedStart = true;
    }
    countFrom = p.start.date;
  }

  let spentBefore = 0;
  let spentToday = 0;
  const boughtToday = new Set(entries.filter((e) => e.kind === 'expense' && e.countsToBudget && entryDate(e) === date).map((e) => e.id));
  for (const e of entries) {
    const d = entryDate(e);
    if (d < countFrom || d > cycle.end) continue;
    if (received !== null && !typedStart && e.kind === 'income') continue; // already in `base`
    const eff = spendEffect(e);
    // Money coming back today (payback/refund/income) is spread over all remaining days, not just today,
    // unless it undoes something bought today.
    const undoesToday = e.kind === 'refund' && !!e.refundOf && boughtToday.has(e.refundOf);
    if (d < date || (d === date && eff < 0 && !undoesToday)) spentBefore += eff;
    else if (d === date) spentToday += eff;
  }

  spentBefore = cents(spentBefore);
  spentToday = cents(spentToday);
  const remaining = cents(base - spentBefore);
  const ww = p.weekendWeight || 1.6;
  let sumWeights = 0;
  let extrasReserved = 0;
  let weekendDaysLeft = 0;
  let workDaysLeft = 0;
  const upcomingExtras: DayPlan['upcomingExtras'] = [];
  for (let d = date; d <= cycle.end; d = addDays(d, 1)) {
    const work = isWorkDay(p, d);
    if (work) workDaysLeft++; else weekendDaysLeft++;
    sumWeights += work ? 1 : ww;
    const x = extrasFor(p, d);
    extrasReserved += x.amount;
    if (x.amount && d !== date) upcomingExtras.push({ date: d, amount: x.amount, label: x.label ?? '' });
  }
  // Extras can't promise money that isn't there: when they don't fit, each gets the same part of what is left.
  const have = Math.max(0, remaining);
  const extraShare = extrasReserved > have ? have / extrasReserved : 1;
  extrasReserved = cents(extrasReserved * extraShare);
  const pool = Math.max(0, remaining - extrasReserved);
  const perUnit = sumWeights > 0 ? pool / sumWeights : 0;
  const weightToday = isWorkDay(p, date) ? 1 : ww;
  const xt = extrasFor(p, date);
  const extraToday = cents(xt.amount * extraShare);
  // rounded to whole money, but never above what is left for the cycle
  const limit = Math.min(Math.round(perUnit * weightToday + xt.amount * extraShare + 1e-9), Math.floor(have));
  const left = cents(limit - spentToday);
  const status: DayPlan['status'] = left < 0 ? 'over' : left < limit * 0.2 ? 'tight' : 'ok';

  return {
    date, cycle, flexibleTotal: base, received: typedStart ? null : received, setAside, spentBefore, remaining,
    daysLeft: daysBetweenInclusive(date, cycle.end), weekendDaysLeft, workDaysLeft,
    extrasReserved, extraShare, extraToday, extraTodayLabel: xt.label,
    weightToday, sumWeights, perWorkDay: Math.round(perUnit), perWeekendDay: Math.round(perUnit * ww),
    limit, spentToday, left, status, upcomingExtras,
  };
}

/** Any later day's limit under this plan (before rounding). Every screen that looks ahead uses this. */
export function limitOn(p: Profile, plan: DayPlan, d: ISODate, pool = Math.max(0, plan.remaining - plan.extrasReserved)): number {
  const per = plan.sumWeights > 0 ? pool / plan.sumWeights : 0;
  return per * (isWorkDay(p, d) ? 1 : p.weekendWeight || 1.6) + extrasFor(p, d).amount * plan.extraShare;
}

/** "This is what I really have left right now": what is already logged that day is not taken off twice. */
export function startFrom(left: number, entries: Entry[], date: ISODate = todayISO()): NonNullable<Profile['start']> {
  const loggedThen = cents(entries.reduce((a, e) => (entryDate(e) === date ? a + spendEffect(e) : a), 0));
  return { date, flexibleLeft: left, auto: false, ...(loggedThen ? { loggedThen } : {}) };
}

/** Delete an entry. A refund makes no sense without its purchase, so it goes too. */
export function withoutEntry(entries: Entry[], id: string): Entry[] {
  return entries.filter((e) => e.id !== id && !(e.kind === 'refund' && e.refundOf === id));
}

/** Change an entry. A refund counts toward the budget exactly when its purchase does. */
export function withEntryPatch(entries: Entry[], id: string, patch: Partial<Entry>): Entry[] {
  const old = entries.find((e) => e.id === id);
  const counts = patch.countsToBudget;
  const follow = !!old && old.kind === 'expense' && counts !== undefined && counts !== old.countsToBudget;
  return entries.map((e) =>
    e.id === id ? { ...e, ...patch } : follow && e.kind === 'refund' && e.refundOf === id ? { ...e, countsToBudget: counts } : e,
  );
}

/**
 * Limit for each remaining day (for week strips). Once today is over its limit, the coming days are worked out from
 * what is really left, so they match the "new plan" shown on Today.
 */
export function projectedLimits(p: Profile, entries: Entry[], date: ISODate = todayISO(), count = 7) {
  const plan = dayPlan(p, entries, date);
  const next = plan.left < 0 && addDays(date, 1) <= plan.cycle.end ? dayPlan(p, entries, addDays(date, 1)) : plan;
  const out: { date: ISODate; limit: number; work: boolean; extra: number }[] = [];
  for (let i = 0; i < count; i++) {
    const d = addDays(date, i);
    if (d > plan.cycle.end) break;
    const work = isWorkDay(p, d);
    const x = extrasFor(p, d).amount;
    // tomorrow's own plan already has the whole-money cap, so it is used as it is
    const limit = i === 0 ? plan.limit : i === 1 && next !== plan ? next.limit : Math.round(limitOn(p, next, d));
    out.push({ date: d, work, extra: x, limit });
  }
  return out;
}

/** Next due date (>= from) for a monthly recurring item. */
export function nextDue(dueDay: number, from: ISODate): ISODate {
  const d = parseISODate(from);
  let c = clampDay(d.getFullYear(), d.getMonth(), dueDay);
  if (c < d) c = clampDay(d.getFullYear(), d.getMonth() + 1, dueDay);
  return toISODate(c);
}

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

let monthFirst = false;
/** US style ("Nov 15") when true, otherwise "15 Nov". The store keeps this in step with the user's region. */
export function setMonthFirst(v: boolean) {
  monthFirst = v;
}
/** "15 Nov" or "Nov 15"; the year is added when asked. */
export function dayMonth(d: Date, withYear = false): string {
  const m = MONTH_SHORT[d.getMonth()];
  const s = monthFirst ? `${m} ${d.getDate()}` : `${d.getDate()} ${m}`;
  return withYear ? `${s}${monthFirst ? ',' : ''} ${d.getFullYear()}` : s;
}
/** "Tue 17 Nov" / "Tue, Nov 17", with the year when it isn't this year. */
export function prettyDate(s: ISODate): string {
  const d = parseISODate(s);
  return `${WEEKDAY_SHORT[d.getDay()]}${monthFirst ? ',' : ''} ${dayMonth(d, d.getFullYear() !== new Date().getFullYear())}`;
}
/** "1–30 Nov" / "Nov 1–30" / "28 Oct – 3 Nov" */
export function dateRange(from: ISODate, to: ISODate): string {
  const a = parseISODate(from);
  const b = parseISODate(to);
  if (a.getMonth() !== b.getMonth()) return `${dayMonth(a)} – ${dayMonth(b)}`;
  const m = MONTH_SHORT[b.getMonth()];
  return monthFirst ? `${m} ${a.getDate()}–${b.getDate()}` : `${a.getDate()}–${b.getDate()} ${m}`;
}
/** "14:40" → "2:40 pm" */
export function clock(hhmm: string): string {
  const m = /^(\d\d):(\d\d)/.exec(hhmm);
  if (!m) return '';
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'am' : 'pm'}`;
}

/**
 * Joining part-way through a pay cycle without saying what's left: assume the flexible money is
 * spread evenly over the cycle, so only the remaining days' share is still available from today.
 */
export function withJoinStart(p: Profile, today: ISODate = todayISO()): Profile {
  if (p.start) return p;
  const cycle = cycleOf(p, today);
  if (today <= cycle.start) return p;
  const left = daysBetweenInclusive(today, cycle.end);
  return { ...p, start: { date: today, flexibleLeft: Math.round((cycleFlexible(p, cycle, today) * left) / cycle.days), auto: true } };
}

/** Expense categories: built-in plus the user's own. */
export const BUILTIN_CATEGORIES = ['Food', 'Transport', 'Groceries', 'Shopping', 'Fun', 'Health', 'Bills', 'Other'] as const;
export function categoriesFor(p: Profile): string[] {
  const seen = new Set<string>(BUILTIN_CATEGORIES.map((c) => c.toLowerCase()));
  const extra = (p.customCategories ?? []).filter((c) => {
    const k = c.trim().toLowerCase();
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const base = BUILTIN_CATEGORIES.filter((c) => c !== 'Other');
  return [...base, ...extra, 'Other'];
}
