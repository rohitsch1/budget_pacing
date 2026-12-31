/** node --experimental-strip-types src/features/capture/list.run.mts */
import { alreadyAdded, parseList } from './list.ts';
import * as cases from './parser.test-cases.ts';

const now = new Date(2026, 11, 31, 10, 0);
let bad = 0;
const check = (name: string, got: unknown, want: unknown) => {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g !== w) { bad++; console.log(`FAIL ${name}\n  got  ${g}\n  want ${w}`); } else console.log(`ok ${name}`);
};
const show = (l: string[], homeCurrency: any = 'USD') => parseList(l, { homeCurrency, now })?.rows.map((r) => `${r.incoming ? '+' : '-'}${r.amount} ${r.payee} ${r.at.slice(5, 16)}${r.notDone ? ' NOT DONE' : ''}`) ?? null;

check('Venmo, row by row', show(['9:41', 'Venmo', 'Transactions', 'You paid Jordan Lee', 'Pizza night', 'Dec 30', '- $18.50', 'Priya Shah paid you', 'Rent share', 'Dec 29', '+ $400.00', 'You paid Marco', 'gas', 'Dec 28', '- $25.00']),
  ['-18.5 Jordan Lee 12-30T12:00', '+400 Priya Shah 12-29T12:00', '-25 Marco 12-28T12:00']);
check('Cash App, column by column', show(['Activity', 'Cash App', 'Blue Bottle', 'Dec 30 at 8:12 AM', 'Uber', 'Dec 30 at 9:02 AM', 'Target', 'Dec 29 at 6:40 PM', '$6.25', '$14.80', '$52.13']),
  ['-6.25 Blue Bottle 12-30T08:12', '-14.8 Uber 12-30T09:02', '-52.13 Target 12-29T18:40']);
check('Bank app, amount on the same line under day headings', show(['Recent transactions', 'Available balance $1,204.33', 'Today', 'Trader Joe’s $24.64', 'Shell $41.00', 'Yesterday', 'Netflix $15.49', 'Payroll deposit +$1,800.00']),
  ['-24.64 Trader Joe’s 12-31T12:00', '-41 Shell 12-31T12:00', '-15.49 Netflix 12-30T12:00', '+1800 Payroll deposit 12-30T12:00']);
check('Google Pay India', show(['Google Pay', 'Transaction history', 'December 2026', 'Third Wave Coffee', '30 December', '₹380', 'Ramesh Kumar', '29 December', '+ ₹1,200', 'Zepto', '29 December', '₹412.50'], 'INR'),
  ['-380 Third Wave Coffee 12-30T12:00', '+1200 Ramesh Kumar 12-29T12:00', '-412.5 Zepto 12-29T12:00']);
check('PhonePe, date under the amount', show(['PhonePe', 'History', 'Paid to', 'Sri Medicals', '₹245', '30 Dec 2026', 'Received from', 'Anita', '₹500', '28 Dec 2026', 'Paid to', 'BESCOM', '₹1,180', '27 Dec 2026'], 'INR'),
  ['-245 Sri Medicals 12-30T12:00', '+500 Anita 12-28T12:00', '-1180 BESCOM 12-27T12:00']);
check('a failed payment is marked', show(['Transactions', 'Swiggy', 'Dec 30', '₹310', 'Failed', 'Ola', 'Dec 30', '₹150', 'Zomato', 'Dec 29', '₹420'], 'INR'),
  ['-310 Swiggy 12-30T12:00 NOT DONE', '-150 Ola 12-30T12:00', '-420 Zomato 12-29T12:00']);
check('names and amounts that do not line up keep the amounts, without names', show(['Coffee Hut', 'Dec 30', 'Lyft', '$4.00', '$9.00', '$12.00']), ['-4 null 12-31T12:00', '-9 null 12-31T12:00', '-12 null 12-31T12:00']);
check('two payments are not a list', show(['Coffee Hut', '$4.00', 'Lyft', '$9.00']), null);
check('a paper receipt is not a list', show(['TRADER JOES', '123 Main St', 'BANANAS 0.99', 'MILK 3.49', 'BREAD 4.29', 'SUBTOTAL 8.77', 'TAX 0.40', 'TOTAL $9.17', 'VISA 4421']), null);

const rows = parseList(['Transactions', 'Hut', 'Dec 30', '$4.00', 'Hut', 'Dec 30', '$4.00', 'Lyft', 'Dec 30', '$9.00'], { homeCurrency: 'USD', now })!.rows;
check('one stored coffee hides one of two equal rows', alreadyAdded(rows, [{ id: 'a', kind: 'expense', amount: 4, at: '2026-12-30T08:00:00' }]), [true, false, false]);

// No single receipt from the reader's own tests may be taken for a list.
const all = Object.values(cases).find(Array.isArray) as any[];
const wrong = all.filter((c) => parseList(c.lines ?? c.input ?? c.text?.split('\n') ?? [], { homeCurrency: c.homeCurrency ?? 'USD', now }));
check(`none of the ${all.length} single receipts is read as a list`, wrong.map((c) => c.name), []);
process.exit(bad ? 1 : 0);
