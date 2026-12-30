/**
 * 20 different people use the app for about ten weeks each: adding, editing, deleting, refunds, paybacks, bills,
 * back-dated spends, overspending. After every change the app's numbers are compared with a second calculator
 * written separately below (whole cents, UTC day numbers), and with rules that must always hold.
 * Run: node --experimental-strip-types src/domain/users.run.mts [-v]
 */
import { registerHooks } from 'node:module';
registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith('@/')) return next(new URL(`../${spec.slice(2)}.ts`, import.meta.url).href, ctx);
    if (spec.startsWith('.') && !/\.\w+$/.test(spec)) return next(`${spec}.ts`, ctx);
    return next(spec, ctx);
  },
});
const b: any = await import('./budget.ts');
const h: any = await import('../features/core/helpers.ts');
const ins: any = await import('../features/core/insights.ts');
const verbose = process.argv.includes('-v');

// ---------------------------------------------------------------- the 20 people
type P = any;
const WK = [1, 2, 3, 4, 5];
const person = (name: string, from: string, x: P): P => ({
  from,
  p: {
    name, region: 'US', country: 'United States', currency: 'USD', payday: 1, payFrequency: 'monthly', payAnchor: null, workDays: WK,
    incomes: [], irregularIncome: false, bills: [], emis: [], routineMonthly: 0, routineItems: [], savingsMonthly: 0, weekendWeight: 1.6,
    dayExtras: [], start: null, goals: [], debts: [], customCategories: [],
    reminders: { morning: false, morningAt: '08:30', evening: false, eveningAt: '21:00', quietWeekends: false }, ...x,
  },
});
const amt = (name: string, amount: number, dueDay = 1, more = {}) => ({ id: name, name, amount, dueDay, ...more });
const goal = (name: string, amount: number, targetDate: string, createdAt: string, saved = 0) => ({ id: name, name, amount, saved, targetDate, createdAt });
const IN = { region: 'IN', country: 'India', currency: 'INR' };
export const PEOPLE: P[] = [
  person('Maya, US, paid on the 1st', '2026-11-01', { incomes: [amt('Pay', 4200)], bills: [amt('Rent', 1450, 3), amt('Phone', 60, 22)], emis: [amt('Car', 310.5, 20)], savingsMonthly: 300, routineMonthly: 400 }),
  person('Arjun, India, Wednesday badminton', '2026-11-01', { ...IN, incomes: [amt('Salary', 80000)], bills: [amt('Rent', 13000, 5)], emis: [amt('Bike', 20000, 10)], routineMonthly: 12000, savingsMonthly: 10000, dayExtras: [{ id: 'w', weekday: 3, amount: 200, label: 'Badminton' }] }),
  person('Tom, UK, paid on the 31st', '2027-01-20', { region: 'OTHER', country: 'United Kingdom', currency: 'GBP', payday: 31, incomes: [amt('Pay', 2650.4, 31)], bills: [amt('Rent', 900, 30), amt('Council tax', 141.33, 1)], savingsMonthly: 150 }),
  person('Jess, US, paid weekly', '2026-11-04', { payFrequency: 'weekly', payAnchor: '2026-11-06', incomes: [amt('Wages', 2600)], bills: [amt('Rent', 1100, 1)], routineMonthly: 260 }),
  person('Luis, US, paid every 2 weeks', '2026-10-28', { payFrequency: 'fortnightly', payAnchor: '2026-12-04', incomes: [amt('Wages', 3400)], bills: [amt('Rent', 1250, 1), amt('Internet', 55.99, 14)], savingsMonthly: 100 }),
  person('Priya, freelancer, varied income', '2026-11-05', { payday: 5, incomes: [amt('Clients', 5100, 5)], irregularIncome: true, bills: [amt('Rent', 1500, 1)], savingsMonthly: 250 }),
  person('Sam, bills bigger than income', '2026-11-10', { payday: 10, incomes: [amt('Pay', 1800, 10)], bills: [amt('Rent', 1500, 12), amt('Power', 420, 20)] }),
  person('Nina, no bills at all', '2026-12-15', { payday: 15, incomes: [amt('Stipend', 900, 15)] }),
  person('Omar, UAE, loan ends mid-cycle', '2026-10-25', { region: 'OTHER', country: 'United Arab Emirates', currency: 'AED', payday: 25, workDays: WK, incomes: [amt('Salary', 14000, 25)], bills: [amt('Rent', 5000, 1)], emis: [amt('Loan', 1200, 5, { endDate: '2026-11-05' })] }),
  person('Ella, saving for a trip', '2026-11-15', { incomes: [amt('Pay', 3900)], bills: [amt('Rent', 1300, 1)], payday: 15, goals: [goal('Trip', 1200, '2027-04-20', '2026-11-15T09:00:00')] }),
  person('Kenji, two goals, paid weekly', '2026-11-02', { payFrequency: 'weekly', payAnchor: '2026-11-02', incomes: [amt('Wages', 3000)], bills: [amt('Rent', 1000, 1)], goals: [goal('Laptop', 900, '2027-01-04', '2026-11-02T09:00:00', 100), goal('Gifts', 200, '2026-12-14', '2026-11-02T09:00:00')] }),
  person('Rosa, works weekends', '2026-11-01', { workDays: [0, 5, 6], incomes: [amt('Pay', 2300)], bills: [amt('Rent', 800, 1)], weekendWeight: 0.7 }),
  person('Ben, no fixed work days', '2026-11-01', { workDays: [], incomes: [amt('Pension', 1950)], bills: [amt('Rent', 700, 1)] }),
  person('Dana, joined part-way', '2026-11-18', { incomes: [amt('Pay', 3600)], bills: [amt('Rent', 1200, 1)], join: true }),
  person('Chris, typed what is really left', '2026-11-12', { incomes: [amt('Pay', 3600)], bills: [amt('Rent', 1200, 1)], typed: 310 }),
  person('Ivy, big Friday plans, little money', '2026-11-01', { incomes: [amt('Pay', 1500)], bills: [amt('Rent', 1250, 1)], dayExtras: [{ id: 'f', weekday: 5, amount: 80, label: 'Dinner out' }] }),
  person('Leo, paid on the 29th over February', '2027-01-29', { payday: 29, incomes: [amt('Pay', 2800, 29)], bills: [amt('Rent', 990, 30)], goals: [goal('Bike', 500, '2027-03-29', '2027-01-29T09:00:00')] }),
  person('Zoe, high earner, everything on', '2026-12-20', { payday: 20, incomes: [amt('Salary', 14500, 20), amt('Rental', 1200.55, 2)], bills: [amt('Mortgage', 4100, 1), amt('Childcare', 1800, 5)], emis: [amt('Car', 640.25, 9, { endDate: '2027-01-09' })], routineMonthly: 1100, savingsMonthly: 2500, dayExtras: [{ id: 's', weekday: 6, amount: 120, label: 'Kids club' }, { id: 't', weekday: 2, amount: 35, label: 'Class' }], goals: [goal('Kitchen', 9000, '2027-08-20', '2026-12-20T09:00:00', 2000)] }),
  person('Raj, India, tiny budget', '2026-11-07', { ...IN, payday: 7, incomes: [amt('Salary', 18000, 7)], bills: [amt('Rent', 6000, 8)], routineMonthly: 5500, savingsMonthly: 1000 }),
  person('Amy, clocks change in her cycle', '2027-03-01', { incomes: [amt('Pay', 3100)], bills: [amt('Rent', 1150, 1)], savingsMonthly: 200 }),
];

// ---------------------------------------------------------------- the second calculator (shares no code with the app)
const DAY = 86400000;
const num = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / DAY;
const iso = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);
const wd = (n: number) => (((n + 4) % 7) + 7) % 7; // 1 Jan 1970 was a Thursday
const c = (x: number) => Math.round(x * 100);
function payIn(y: number, m: number, day: number) {
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return Date.UTC(y, m, Math.min(day, last)) / DAY;
}
function myCycle(p: P, n: number): [number, number, number] { // start, end, serial number
  if (p.payFrequency !== 'monthly') {
    const len = p.payFrequency === 'weekly' ? 7 : 14;
    let s = num(p.payAnchor);
    while (s > n) s -= len;
    while (s + len <= n) s += len;
    return [s, s + len - 1, s / len];
  }
  const d = new Date(n * DAY);
  for (let k = 1; k >= -1; k--) {
    const s = payIn(d.getUTCFullYear(), d.getUTCMonth() + k, p.payday);
    if (s <= n) return [s, payIn(d.getUTCFullYear(), d.getUTCMonth() + k + 1, p.payday) - 1, d.getUTCFullYear() * 12 + d.getUTCMonth() + k];
  }
  throw new Error('no cycle');
}
/** A goal is funded in equal parts from the cycle it was added, and stops when it is full. */
function myGoal(p: P, g: P, n: number) {
  const made = num(g.asOf ?? g.createdAt);
  const [s0, , k0] = myCycle(p, made);
  const k = Math.round(myCycle(p, n)[2] - k0);
  const need = Math.max(0, g.amount - g.saved);
  if (p.payFrequency === 'monthly') {
    const a = new Date(made * DAY), z = new Date(num(g.targetDate) * DAY);
    const months = Math.max(1, (z.getUTCFullYear() - a.getUTCFullYear()) * 12 + z.getUTCMonth() - a.getUTCMonth() + (z.getUTCDate() >= a.getUTCDate() ? 1 : 0));
    const part = Math.ceil(need / months);
    return Math.min(part, Math.max(0, need - part * k));
  }
  const len = p.payFrequency === 'weekly' ? 7 : 14;
  const times = Math.max(1, Math.floor((num(g.targetDate) - s0) / len) + 1);
  const month = Math.ceil(((need / times) * 365) / (12 * len) - 1e-9);
  const part = (month * 12 * len) / 365;
  return Math.ceil((Math.min(part, Math.max(0, need - part * k)) * 365) / (12 * len) - 1e-9);
}
function myFlexible(p: P, n: number) {
  const [s, e] = myCycle(p, n);
  let f = p.incomes.reduce((a: number, x: P) => a + c(x.amount), 0);
  if (p.irregularIncome) f = Math.round((f / 100) * 0.85) * 100;
  for (const x of p.bills) f -= c(x.amount);
  for (const x of p.emis) if (!x.endDate || num(x.endDate) >= s) f -= c(x.amount); // a payment falls in this cycle
  f -= c(p.routineMonthly) + c(p.savingsMonthly);
  for (const g of p.goals) f -= c(myGoal(p, g, n));
  return p.payFrequency === 'monthly' ? f : Math.round((f / 100) * 12 * (e - s + 1) / 365) * 100;
}
const sign = (e: P) => (!e.countsToBudget ? 0 : e.kind === 'expense' ? c(e.amount) : -c(e.amount));
function mine(p: P, entries: P[], date: string) {
  const n = num(date);
  const [s, e] = myCycle(p, n);
  let base = myFlexible(p, n);
  let from = s;
  const st = p.start;
  if (st && num(st.date) >= s && num(st.date) <= n) {
    from = num(st.date);
    base = st.auto ? Math.round((base / 100) * (e - from + 1) / (e - s + 1)) * 100 : c(st.flexibleLeft) + c(st.loggedThen ?? 0);
  }
  let before = 0;
  let today = 0;
  for (const x of entries) {
    const d = num(x.at);
    if (d < from || d > n) continue;
    // Taking back something bought today undoes it today; any other money back is shared over the days left.
    const undo = x.kind === 'refund' && entries.some((y) => y.id === x.refundOf && y.kind === 'expense' && y.countsToBudget && num(y.at) === n);
    if (d === n && (sign(x) > 0 || undo)) today += sign(x);
    else before += sign(x);
  }
  const have = Math.max(0, base - before);
  let extras = 0;
  let shares = 0;
  const w = (d: number) => (p.workDays.includes(wd(d)) ? 1 : p.weekendWeight);
  const x = (d: number) => p.dayExtras.filter((q: P) => q.weekday === wd(d)).reduce((a: number, q: P) => a + c(q.amount), 0);
  for (let d = n; d <= e; d++) { extras += x(d); shares += w(d); }
  const cut = extras > have ? have / extras : 1; // can't promise extras there is no money for
  const raw = (Math.max(0, have - extras) * w(n)) / shares + x(n) * cut;
  const limit = Math.min(Math.round(raw / 100 + 1e-9), Math.floor(have / 100)) * 100; // never above what is left
  return { base, before, today, remaining: base - before, limit, left: limit - today, daysLeft: e - n + 1, end: iso(e) };
}

// ---------------------------------------------------------------- running it
const problems = new Map<string, { n: number; first: string }>();
let checks = 0;
const say = (rule: string, who: string, when: string, detail: string) => {
  const x = problems.get(rule);
  if (x) x.n++;
  else problems.set(rule, { n: 1, first: `${who}, ${when}: ${detail}` });
};
const ok = (cond: boolean, rule: string, who: string, when: string, detail: () => string) => {
  checks++;
  if (!cond) say(rule, who, when, detail());
};
const near = (a: number, z: number) => Math.abs(a - z) < 0.006;

function compare(p: P, entries: P[], date: string, step: string) {
  const a = b.dayPlan(p, entries, date);
  const m = mine(p, entries, date);
  const w = p.name;
  const at = `${date} after ${step}`;
  for (const [k, got, want] of [
    ['money for the cycle', a.flexibleTotal, m.base], ['spent before today', a.spentBefore, m.before], ['spent today', a.spentToday, m.today],
    ["today's limit", a.limit, m.limit], ['left today', a.left, m.left], ['days left', a.daysLeft, m.daysLeft * 100],
  ] as const) ok(near(got, want / 100), `${k} is right`, w, at, () => `app ${got}, should be ${want / 100}`);
  ok(Object.values(a).every((v) => typeof v !== 'number' || Number.isFinite(v)), 'every number is a real number', w, at, () => JSON.stringify(a));
  ok(a.limit <= Math.max(0, a.remaining) + 0.005, "today's limit is never more than the money left", w, at, () => `limit ${a.limit}, left for the cycle ${a.remaining}`);
  ok(a.status === (m.left < 0 ? 'over' : m.left < m.limit * 0.2 ? 'tight' : 'ok'), 'the On track / Over label is right', w, at, () => `says ${a.status} with ${m.left / 100} left`);
  // the other screens
  const strip = b.projectedLimits(p, entries, date, a.daysLeft);
  ok(strip[0].limit === a.limit, 'the day strip starts with today', w, at, () => `${strip[0].limit} vs ${a.limit}`);
  const promised = strip.slice(1).reduce((s: number, d: P) => s + d.limit, 0) + Math.max(a.limit, a.spentToday);
  ok(promised <= Math.max(a.remaining, a.spentToday, 0) + strip.length * 0.5 + 0.01, 'all the days together never promise more than is left', w, at, () => `promises ${promised}, has ${a.remaining}`);
  if (a.left < 0 && strip[1]) {
    const t = b.dayPlan(p, entries, b.addDays(date, 1));
    const o = h.overPlan(p, entries, a);
    ok(o.tomorrowNow === t.limit && strip[1].limit === t.limit, 'the new plan, the strip and tomorrow agree', w, at, () => `card ${o.tomorrowNow}, strip ${strip[1].limit}, tomorrow ${t.limit}`);
  }
  const s = h.cycleSummary(a);
  ok(near(s.left, (m.base - m.before - m.today) / 100), 'left this cycle is right', w, at, () => `${s.left} vs ${(m.base - m.before - m.today) / 100}`);
  return a;
}

let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const cats = ['Food', 'Transport', 'Groceries', 'Shopping', 'Fun'];
const rows: string[] = [];

for (const { p: raw, from } of PEOPLE) {
  const { join, typed, ...rest } = raw;
  let p: P = rest;
  const who = p.name;
  let entries: P[] = [];
  let id = 0;
  const add = (date: string, kind: string, amount: number, more: P = {}) => {
    const e = { id: `e${++id}`, kind, amount, currency: p.currency, category: kind === 'expense' ? cats[id % 5] : 'Income', source: 'manual', at: `${date}T${String(8 + (id % 12)).padStart(2, '0')}:00:00`, createdAt: date, countsToBudget: true, ...more };
    entries = [e, ...entries];
    return e;
  };
  const drop = (e: P) => { entries = b.withoutEntry ? b.withoutEntry(entries, e.id) : entries.filter((x) => x.id !== e.id); };
  const edit = (e: P, patch: P) => { entries = b.withEntryPatch ? b.withEntryPatch(entries, e.id, patch) : entries.map((x) => (x.id === e.id ? { ...x, ...patch } : x)); };

  if (join) p = b.withJoinStart(p, from);
  if (typed != null) {
    // logged lunch first, then told the app what is really left: that figure already has lunch taken out
    add(from, 'expense', 40);
    p = { ...p, start: b.startFrom ? b.startFrom(typed, entries, from) : { date: from, flexibleLeft: typed, auto: false } };
    const a = b.dayPlan(p, entries, from);
    ok(near(a.flexibleTotal - a.spentBefore - a.spentToday, typed), 'typing what is really left gives exactly that', who, from, () => `typed ${typed}, app counts ${a.flexibleTotal - a.spentBefore - a.spentToday}`);
  }
  const first = b.dayPlan(p, entries, from);
  let cycleBase: number | null = null;
  let cycleStart = '';
  const small = p.currency === 'INR' ? 60 : 1;

  for (let i = 0; i < 75; i++) {
    const day = b.addDays(from, i);
    let a = compare(p, entries, day, 'opening the app');
    if (a.cycle.start !== cycleStart) { cycleStart = a.cycle.start; cycleBase = a.flexibleTotal; }
    ok(near(a.flexibleTotal, cycleBase as number), "the cycle's money doesn't change just because a day passed", who, day, () => `was ${cycleBase}, now ${a.flexibleTotal}`);

    // changing the plan part-way: a raise, then a new bill
    if (i === 38) {
      p = { ...p, incomes: p.incomes.map((x: P, j: number) => (j ? x : { ...x, amount: x.amount * 1.1 })) };
      compare(p, entries, day, 'a raise');
      p = { ...p, bills: [...p.bills, amt('Gym', 19.99 * small, 28)] };
      a = compare(p, entries, day, 'adding a bill');
      cycleBase = a.flexibleTotal;
    }

    // 1-3 spends with cents, sometimes far over
    const n = 1 + Math.floor(rnd() * 3);
    for (let k = 0; k < n; k++) {
      const x = Math.max(0.01, Math.round((a.limit * (0.1 + rnd() * 0.5) + rnd() * 5 * small) * 100) / 100);
      const was = b.dayPlan(p, entries, day);
      add(day, 'expense', x);
      a = compare(p, entries, day, `adding ${x}`);
      ok(near(was.left - a.left, x), 'adding a spend lowers left today by exactly that', who, day, () => `added ${x}, moved ${was.left - a.left}`);
    }
    const before = b.dayPlan(p, entries, day);
    const undo = (what: string) => {
      const z = compare(p, entries, day, `undoing ${what}`);
      ok(near(z.left, before.left) && near(z.remaining, before.remaining), 'deleting puts every number back', who, day, () => `${what}: left was ${before.left}, now ${z.left}`);
    };
    const kind = i % 9;
    if (kind === 0) { const e = add(day, 'expense', 25 * small); compare(p, entries, day, 'a spend'); drop(e); undo('a spend'); }
    if (kind === 1) { const e = add(day, 'expense', 25 * small); edit(e, { amount: 7.35 * small }); compare(p, entries, day, 'editing the amount'); edit(e, { at: `${b.addDays(day, -2)}T10:00:00` }); compare(p, entries, day, 'moving it 2 days back'); drop(e); undo('an edited spend'); }
    if (kind === 2) {
      const e = add(day, 'expense', 48.2 * small);
      add(day, 'refund', 48.2 * small, { refundOf: e.id });
      const z = compare(p, entries, day, 'buying and returning it the same day');
      ok(near(z.left, before.left), 'buying and returning the same day changes nothing', who, day, () => `left was ${before.left}, now ${z.left}`);
      drop(e); undo('a purchase that had a refund');
    }
    if (kind === 3) { const e = add(day, 'payback', 90 * small); compare(p, entries, day, 'a friend paying back'); drop(e); undo('a payback'); }
    if (kind === 4 && p.bills[0]) { const e = add(day, 'expense', p.bills[0].amount, { category: 'Bills', countsToBudget: false }); const z = compare(p, entries, day, 'paying a planned bill'); ok(near(z.left, before.left), 'paying a planned bill leaves today alone', who, day, () => `${before.left} → ${z.left}`); drop(e); undo('a planned bill'); }
    if (kind === 5) add(day, 'expense', Math.max(5, Math.round(before.limit * 1.8 * 100) / 100)); // a bad day, kept
    if (kind === 6) { const e = add(day, 'expense', 33.33 * small); add(day, 'refund', 33.33 * small, { refundOf: e.id }); edit(e, { countsToBudget: false }); const z = compare(p, entries, day, 'marking a refunded purchase as planned'); ok(near(z.remaining, before.remaining), 'a planned purchase and its refund cancel out', who, day, () => `cycle money ${before.remaining} → ${z.remaining}`); drop(e); undo('it'); }
    if (kind === 7 && before.left > 0) { const e = add(day, 'expense', before.left); const z = compare(p, entries, day, 'spending exactly what is left'); ok(z.status !== 'over', 'spending exactly the limit is not "over"', who, day, () => `left ${z.left}`); drop(e); undo('it'); }
    if (kind === 8) add(b.addDays(day, -1), 'expense', 12.4 * small); // remembered yesterday's spend
    compare(p, entries, day, 'the day ended');

    // Insights agrees with Today and its own parts add up
    if (i % 6 === 5) {
      const plan = b.dayPlan(p, entries, day);
      const r = ins.buildInsights(p, entries, plan, day);
      const last = r.daily[r.daily.length - 1];
      ok(near(last.spent, Math.max(0, plan.spentToday)) && last.limit === plan.limit, "the Insights chart matches Today", who, day, () => `${last.spent}/${last.limit} vs ${plan.spentToday}/${plan.limit}`);
      const sum = r.categories.reduce((s: number, x: P) => s + x.amount, 0);
      ok(near(sum, r.catTotal), 'categories add up to the total', who, day, () => `${sum} vs ${r.catTotal}`);
      const wk = r.weeks.reduce((s: number, x: P) => s + x.spent, 0);
      ok(near(wk, r.netTotal), 'weeks add up to the same total as categories', who, day, () => `weeks ${wk}, categories ${r.netTotal}`);
      const planned = r.weeks.reduce((s: number, x: P) => s + x.plan, 0);
      ok(Math.abs(planned - Math.max(0, plan.flexibleTotal)) <= r.weeks.length, 'planned weeks add up to the cycle', who, day, () => `weeks ${planned}, cycle ${plan.flexibleTotal}`);
    }
  }

  // someone who spends exactly what the app says every day ends the cycle at about zero, never below
  {
    let e: P[] = typed != null ? entries.filter((x) => x.id === 'e1') : [];
    const end = first.cycle.end;
    for (let d = from; d <= end; d = b.addDays(d, 1)) {
      const a = b.dayPlan(p, e, d);
      if (a.left > 0) e = [{ id: d, kind: 'expense', amount: a.left, at: `${d}T12:00:00`, countsToBudget: true, category: 'Food' }, ...e];
    }
    const a = b.dayPlan(p, e, end);
    const over = a.flexibleTotal - a.spentBefore - a.spentToday;
    if (first.flexibleTotal >= 0) ok(over > -0.005 && over < 1.01, 'following the app exactly uses the money up, no more', who, end, () => `ends at ${over}`);
  }
  // every goal is set aside once, in full, in time
  for (const g of p.goals) {
    let put = 0;
    let c0 = b.cycleOf(p, g.createdAt.slice(0, 10));
    const scale = p.payFrequency === 'monthly' ? 1 : (12 * c0.days) / 365;
    while (c0.start <= g.targetDate) {
      const others = { ...p, goals: p.goals.filter((x: P) => x !== g) };
      put += (b.planTotals(p, c0.start < g.createdAt.slice(0, 10) ? g.createdAt.slice(0, 10) : c0.start).goals - b.planTotals(others, c0.start < g.createdAt.slice(0, 10) ? g.createdAt.slice(0, 10) : c0.start).goals) * scale;
      c0 = b.cycleOf(p, b.addDays(c0.end, 1));
    }
    const need = g.amount - g.saved;
    ok(put >= need - 0.01 && put <= need + 2, 'a goal is set aside once, in full, by its date', who, g.name, () => `needs ${need}, the plan takes ${Math.round(put)}`);
  }
  // bills listed as due = every due date that falls in the cycle
  for (let d = from, k = 0; k < 4; k++) {
    const plan = b.dayPlan(p, [], d);
    const got = h.billsInCycle(p, plan);
    let want = 0;
    for (let n = num(plan.cycle.start); n <= num(plan.cycle.end); n++) {
      const t = new Date(n * DAY);
      for (const x of [...p.bills, ...p.emis.filter((q: P) => !q.endDate || num(q.endDate) >= n)]) if (payIn(t.getUTCFullYear(), t.getUTCMonth(), x.dueDay) === n) want++;
    }
    ok(got.upcoming.length + got.passed.length === want, 'every bill due in the cycle is listed', who, `${plan.cycle.start} to ${plan.cycle.end}`, () => `lists ${got.upcoming.length + got.passed.length}, due ${want}`);
    d = b.addDays(plan.cycle.end, 1);
  }
  rows.push(`${who.padEnd(38)} ${String(first.flexibleTotal).padStart(9)} for the cycle, first day ${first.limit}, ${id} entries`);
}

// --export=<file> --on=<date>: the same people with three weeks of entries, plus what every screen should say
const out = process.argv.find((x) => x.startsWith('--export='))?.slice(9);
if (out) {
  const on = process.argv.find((x) => x.startsWith('--on='))?.slice(5) ?? '2026-12-30';
  const people = PEOPLE.map(({ p: raw }) => {
    const { join: _j, typed: _t, ...p } = raw;
    if (p.goals.length) p.goals = p.goals.map((g: P) => ({ ...g, targetDate: b.addDays(on, 120), createdAt: `${b.addDays(on, -50)}T09:00:00` }));
    if (_t != null) p.start = { date: b.addDays(on, -2), flexibleLeft: _t, auto: false };
    if (_j) p.start = { date: b.addDays(on, -9), flexibleLeft: 1, auto: true };
    let list: P[] = [];
    const put = (d: string, kind: string, amount: number, more: P = {}) => (list = [{ id: `x${list.length}`, kind, amount: Math.round(amount * 100) / 100, currency: p.currency, category: kind === 'expense' ? cats[list.length % 5] : 'Income', source: 'manual', at: `${d}T09:${String(10 + (list.length % 45))}:00`, createdAt: d, countsToBudget: true, ...more }, ...list]);
    for (let i = 24; i >= 0; i--) {
      const d = b.addDays(on, -i);
      const m = mine(p, list, d);
      put(d, 'expense', Math.max(3, (m.limit / 100) * (0.2 + rnd() * (i % 7 === 3 ? 1.5 : 0.6))));
      if (i % 6 === 2) put(d, 'payback', Math.max(2, m.limit / 400));
      if (i % 10 === 5 && p.bills[0]) put(d, 'expense', p.bills[0].amount, { category: 'Bills', countsToBudget: false, payee: p.bills[0].name });
    }
    const see = (l: P[]) => { const m = mine(p, l, on); return { limit: m.limit / 100, spent: m.today / 100, left: m.left / 100, cycleLeft: (m.base - m.before - m.today) / 100, days: m.daysLeft }; };
    const plus = (amount: number) => see([{ id: 'new', kind: 'expense', amount, at: on, countsToBudget: true }, ...list]);
    return { p, entries: list, start: see(list), added: plus(12.34), edited: plus(20.5), over: plus(Math.max(30, see(list).limit * 2)), overAmount: Math.max(30, see(list).limit * 2) };
  });
  (await import('node:fs')).writeFileSync(out, JSON.stringify(people));
}
if (verbose) rows.forEach((r) => console.log(r));
for (const [rule, x] of problems) console.log(`FAIL ${rule}: ${x.n}×\n       ${x.first}`);
console.log(`${checks} checks on ${PEOPLE.length} people, ${problems.size} rules broken`);
process.exit(problems.size ? 1 : 0);
