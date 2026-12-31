// Budget engine check against the design sample. Run: node --experimental-strip-types src/domain/budget.run.mts
import { cents, cycleFlexible, cycleOf, paysPerMonth, dayPlan, planTotals, projectedLimits } from './budget.ts';

const p: any = {
  payday: 1, workDays: [1, 2, 3, 4, 5], incomes: [{ amount: 80000 }], bills: [{ amount: 13000 }], emis: [{ amount: 20000 }],
  routineMonthly: 12000, savingsMonthly: 10000, weekendWeight: 1.6,
  dayExtras: [{ weekday: 3, amount: 200, label: 'Badminton' }], start: null,
};
const e: any[] = [
  { kind: 'expense', amount: 13050, countsToBudget: true, at: '2026-11-10T10:00' },
  { kind: 'expense', amount: 650, countsToBudget: true, at: '2026-11-15T11:00' },
];
let fails = 0;
const check = (name: string, got: number, want: number) => {
  const ok = got === want;
  if (!ok) fails++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${got}${ok ? '' : ` (want ${want})`}`);
};
const sun = dayPlan(p, e, '2026-11-15');
check('Sunday limit', sun.limit, 973);
check('Sunday left after ₹650', sun.left, 323);
check('extras reserved', sun.extrasReserved, 400);
check('weekday share', sun.perWorkDay, 608);
const withBack = dayPlan(p, [...e, { kind: 'payback', amount: 1200, countsToBudget: true, at: '2026-11-15T21:00' }], '2026-11-15');
check('payback spread (today gains < 1200)', withBack.limit > 973 && withBack.limit < 973 + 1200 ? 1 : 0, 1);
// weekly pay: anchor Fri 2026-11-06 → cycle containing Sun 15 Nov is Fri 13 – Thu 19
const wk = cycleOf({ ...p, payFrequency: 'weekly', payAnchor: '2026-11-06' }, '2026-11-15');
check('weekly cycle start', Number(wk.start.slice(8)), 13);
check('weekly cycle days', wk.days, 7);
// fortnightly anchored in the future still works backwards
const fn = cycleOf({ ...p, payFrequency: 'fortnightly', payAnchor: '2026-12-04' }, '2026-11-15');
check('fortnightly start day', Number(fn.start.slice(8)), 6);
// auto join start follows plan edits: raising income raises the base
const auto = { ...p, start: { date: '2026-11-15', flexibleLeft: 1, auto: true } };
const a1 = dayPlan(auto, [], '2026-11-15').flexibleTotal;
const a2 = dayPlan({ ...auto, incomes: [{ amount: 110000 }] }, [], '2026-11-15').flexibleTotal;
check('auto start = 16/30 of flexible', a1, Math.round((25000 * 16) / 30));
check('auto start follows edits', a2 - a1, 16000);
// expired EMI stops counting; goals are set aside
check('expired EMI ignored', planTotals({ ...p, emis: [{ amount: 20000, endDate: '2026-10-05' }] }, '2026-11-15').emis, 0);
check('goal monthly', planTotals({ ...p, goals: [{ amount: 12000, saved: 0, targetDate: '2027-04-15' }] }, '2026-11-15').goals, 2000);
check('irregular 85%', planTotals({ ...p, irregularIncome: true }, '2026-11-15').income, 68000);
// after an overspend the coming days match tomorrow's real limit; before it they don't move
const big = [...e, { kind: 'expense', amount: 3000, countsToBudget: true, at: '2026-11-15T12:00' }];
check('week strip follows an overspend', projectedLimits(p, big, '2026-11-15')[1].limit, dayPlan(p, big, '2026-11-16').limit);
check('week strip without overspend', projectedLimits(p, e, '2026-11-15')[1].limit, 608);
check('cents in income are kept', planTotals({ ...p, incomes: [{ amount: 4200.75 }] }, '2026-11-15').income, 4200.75);
// people type their paycheck: a whole paycheck must come back out of every pay cycle
for (const [payFrequency, pay] of [['weekly', 950], ['weekly', 1234.56], ['fortnightly', 1800], ['fortnightly', 2417.33]]) {
  const q = { ...p, payFrequency, payAnchor: '2026-11-13', bills: [], emis: [], goals: [], routineMonthly: 0, savingsMonthly: 0, incomes: [{ amount: cents(pay * paysPerMonth({ payFrequency })) }] };
  check(`${payFrequency} paycheck of ${pay} is all there`, cycleFlexible(q, cycleOf(q, '2026-11-15'), '2026-11-15'), Math.round(pay));
  check(`${payFrequency} paycheck of ${pay} shows back the same`, cents(q.incomes[0].amount / paysPerMonth(q)), pay);
}
// switching between "money received" and the usual plan never counts the same pay twice, and switching back restores it
{
  const { planOnReceived } = await import('./budget.ts');
  const q = { ...p, irregularIncome: true, receivedFrom: '2026-11-01' };
  const got = [...e.filter((x: any) => x.kind === 'expense'), { id: 'pay', kind: 'income', amount: 70000, countsToBudget: true, at: '2026-11-10T09:00' }] as any;
  const off = planOnReceived(q as any, got, false, '2026-11-15');
  check('switching off drops the logged pay', dayPlan(off.profile, off.entries, '2026-11-15').remaining, dayPlan({ ...q, receivedFrom: null } as any, got.filter((x: any) => x.id !== 'pay'), '2026-11-15').remaining);
  const again = planOnReceived(off.profile, off.entries, true, '2026-11-15');
  check('switching back on counts it once', dayPlan(again.profile, again.entries, '2026-11-15').remaining, dayPlan(q as any, got, '2026-11-15').remaining);
}
process.exit(fails ? 1 : 0);
