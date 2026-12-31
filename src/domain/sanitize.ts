/**
 * Makes saved or restored data safe to use: wrong types are fixed or dropped so one bad value can never
 * crash the budget engine. Pure, so it can be tested without the app.
 */
import type { CurrencyCode, DayExtra, Debt, Emi, Entry, EntryKind, EntrySource, Goal, PayFrequency, PendingImport, Profile, Recurring, Weekday } from './types';

type Obj = Record<string, unknown>;
const CURRENCIES: CurrencyCode[] = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'CAD', 'AUD'];
const FREQS: PayFrequency[] = ['monthly', 'twicemonthly', 'fourweekly', 'fortnightly', 'weekly'];
const KINDS: EntryKind[] = ['expense', 'refund', 'payback', 'income'];
const SOURCES: EntrySource[] = ['manual', 'share', 'screenshot'];

const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d);
const optStr = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);
/** Finite, not negative, at most 999,999,999. Accepts numbers stored as text. */
const num = (v: unknown, d = 0): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.min(Math.max(0, n), 999_999_999) : d;
};
const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);
const day = (v: unknown, d = 1): number => Math.min(31, Math.max(1, Math.round(num(v, d)) || d));
/** A real calendar date (yyyy-mm-dd at the start), or null. */
const isoDate = (v: unknown): string | null => {
  const m = typeof v === 'string' ? /^(\d{4})-(\d\d)-(\d\d)/.exec(v) : null;
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]) ? m[0] : null;
};
const weekday = (v: unknown): Weekday | null => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 6 ? (v as Weekday) : null);
const time = (v: unknown, d: string): string => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : d);
const list = <T>(v: unknown, f: (x: Obj, i: number) => T | null): T[] =>
  Array.isArray(v) ? v.map((x, i) => (isObj(x) ? f(x, i) : null)).filter((x): x is T => x !== null) : [];

const recurring = (prefix: string) => (x: Obj, i: number): Recurring => ({
  id: str(x.id) || `${prefix}_${i}`,
  name: str(x.name),
  amount: num(x.amount),
  dueDay: day(x.dueDay),
});

export function cleanProfile(v: unknown, def: Profile): Profile {
  const p = isObj(v) ? v : {};
  const r = isObj(p.reminders) ? p.reminders : {};
  const start = isObj(p.start) && isoDate(p.start.date) ? p.start : null;
  const items = list(p.routineItems, (x, i) => ({ id: str(x.id) || `rt_${i}`, name: str(x.name), amount: num(x.amount) }));
  return {
    name: str(p.name),
    feeling: optStr(p.feeling),
    region: p.region === 'IN' || p.region === 'US' || p.region === 'OTHER' ? p.region : def.region,
    country: str(p.country, def.country),
    currency: CURRENCIES.includes(p.currency as CurrencyCode) ? (p.currency as CurrencyCode) : def.currency,
    payday: day(p.payday),
    payday2: p.payday2 == null ? undefined : day(p.payday2),
    payFrequency: FREQS.includes(p.payFrequency as PayFrequency) ? (p.payFrequency as PayFrequency) : 'monthly',
    payAnchor: isoDate(p.payAnchor),
    workDays: Array.isArray(p.workDays) ? [...new Set(p.workDays.map(weekday).filter((x): x is Weekday => x !== null))].sort() : def.workDays,
    incomes: list(p.incomes, recurring('inc')),
    irregularIncome: bool(p.irregularIncome, false),
    irregularFactor: typeof p.irregularFactor === 'number' && p.irregularFactor > 0 && p.irregularFactor <= 1 ? p.irregularFactor : undefined,
    receivedFrom: isoDate(p.receivedFrom),
    bills: list(p.bills, recurring('bill')),
    emis: list(p.emis, (x, i): Emi => ({
      ...recurring('emi')(x, i),
      monthsLeft: x.monthsLeft == null ? null : Math.round(num(x.monthsLeft)) || null,
      endDate: isoDate(x.endDate),
    })),
    routineMonthly: items.length ? items.reduce((a, x) => a + x.amount, 0) : num(p.routineMonthly),
    routineItems: items,
    savingsMonthly: num(p.savingsMonthly),
    weekendWeight: Math.min(3, Math.max(0.5, num(p.weekendWeight, def.weekendWeight) || def.weekendWeight)),
    dayExtras: list(p.dayExtras, (x, i): DayExtra | null => {
      const wd = weekday(x.weekday);
      return wd === null ? null : { id: str(x.id) || `dx_${i}`, weekday: wd, amount: num(x.amount), label: str(x.label, 'Extra') };
    }),
    start: start ? { date: isoDate(start.date) as string, flexibleLeft: typeof start.flexibleLeft === 'number' && Number.isFinite(start.flexibleLeft) ? start.flexibleLeft : num(start.flexibleLeft), auto: bool(start.auto, false), loggedThen: typeof start.loggedThen === 'number' && Number.isFinite(start.loggedThen) ? start.loggedThen : undefined } : null,
    savedSoFar: num(p.savedSoFar),
    debts: list(p.debts, (x, i): Debt => ({ id: str(x.id) || `debt_${i}`, label: str(x.label, 'Someone'), amount: num(x.amount), dir: x.dir === 'owed' ? 'owed' : 'owe' })),
    goals: list(p.goals, (x, i): Goal | null => {
      const t = isoDate(x.targetDate);
      return t ? { id: str(x.id) || `goal_${i}`, name: str(x.name, 'Goal'), amount: num(x.amount), targetDate: t, saved: num(x.saved), createdAt: str(x.createdAt), asOf: isoDate(x.asOf) ?? undefined } : null;
    }),
    customCategories: Array.isArray(p.customCategories) ? p.customCategories.filter((c): c is string => typeof c === 'string' && !!c.trim()) : [],
    overAckDate: isoDate(p.overAckDate),
    awayAckDate: isoDate(p.awayAckDate),
    reminders: {
      morning: bool(r.morning, def.reminders.morning),
      morningAt: time(r.morningAt, def.reminders.morningAt),
      evening: bool(r.evening, def.reminders.evening),
      eveningAt: time(r.eveningAt, def.reminders.eveningAt),
      quietWeekends: bool(r.quietWeekends, def.reminders.quietWeekends),
    },
  };
}

/** Entries without a usable date or amount are dropped: they can't be counted. */
export function cleanEntries(v: unknown, currency: CurrencyCode): Entry[] {
  return list(v, (x, i): Entry | null => {
    const amount = num(x.amount);
    if (!isoDate(x.at) || amount <= 0) return null;
    const kind = KINDS.includes(x.kind as EntryKind) ? (x.kind as EntryKind) : 'expense';
    return {
      id: str(x.id) || `e_${i}`,
      kind,
      amount,
      currency: CURRENCIES.includes(x.currency as CurrencyCode) ? (x.currency as CurrencyCode) : currency,
      category: str(x.category) || (kind === 'expense' ? 'Other' : 'Income'),
      payee: optStr(x.payee),
      note: optStr(x.note),
      method: optStr(x.method),
      methodTag: optStr(x.methodTag) as Entry['methodTag'],
      ref: optStr(x.ref),
      app: optStr(x.app),
      source: SOURCES.includes(x.source as EntrySource) ? (x.source as EntrySource) : 'manual',
      at: x.at as string,
      createdAt: str(x.createdAt) || (x.at as string),
      countsToBudget: bool(x.countsToBudget, true),
      refundOf: optStr(x.refundOf),
    };
  });
}

export function cleanPending(v: unknown): PendingImport[] {
  return list(v, (x, i): PendingImport | null =>
    optStr(x.imageUri) || optStr(x.text)
      ? { id: str(x.id) || `p_${i}`, source: SOURCES.includes(x.source as EntrySource) ? (x.source as EntrySource) : 'share', imageUri: optStr(x.imageUri), text: optStr(x.text), createdAt: str(x.createdAt) }
      : null,
  );
}
