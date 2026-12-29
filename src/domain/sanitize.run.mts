// Damaged-data and amount checks. Run: node --experimental-strip-types src/domain/sanitize.run.mts
import { dateRange, dayMonth, setMonthFirst } from './budget.ts';
import { cleanDecimal, fmt } from './money.ts';
import { cleanEntries, cleanPending, cleanProfile } from './sanitize.ts';

let fails = 0;
const check = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fails++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${JSON.stringify(got)}${ok ? '' : ` (want ${JSON.stringify(want)})`}`);
};
const def: any = { name: '', region: 'US', country: 'United States', currency: 'USD', payday: 1, workDays: [1, 2, 3, 4, 5], incomes: [], bills: [], emis: [], routineItems: [], dayExtras: [], debts: [], goals: [], customCategories: [], weekendWeight: 1.6, start: null, reminders: {}, plus: true };
check('null incomes', cleanProfile({ ...def, incomes: null, bills: 'x' }, def).incomes, []);
check('no profile at all', cleanProfile(undefined, def).currency, 'USD');
check('text amounts become numbers', cleanProfile({ ...def, incomes: [{ id: 'a', name: 'Pay', amount: '057', dueDay: 1 }] }, def).incomes[0].amount, 57);
const good = { id: 'e1', kind: 'expense', amount: '12.50', currency: 'USD', category: 'Food', source: 'manual', at: '2026-12-30T10:00:00', createdAt: '', countsToBudget: true };
const cleaned = cleanEntries([good, { id: 'e2', amount: 5 }, null, 'x', { ...good, id: 'e3', at: 'yesterday' }], 'USD');
check('entries without a usable date are dropped', cleaned.length, 1);
check('text entry amount', cleaned[0].amount, 12.5);
check('pending not a list', cleanPending({ a: 1 } as any), []);
check('4.75 keeps its cents', cleanDecimal('4.75'), '4.75');
check('1.2.3 is one valid number', cleanDecimal('1.2.3'), '1.23');
check('$1,234.567', cleanDecimal('$1,234.567'), '1234.56');
check('.5', cleanDecimal('.5'), '0.5');
check('cents are shown', fmt(4.75, 'USD'), '$4.75');
setMonthFirst(true);
check('US date', dayMonth(new Date(2026, 11, 30)), 'Dec 30');
check('range over new year', dateRange('2026-12-15', '2027-01-14').includes('Jan'), true);
process.exit(fails ? 1 : 0);
