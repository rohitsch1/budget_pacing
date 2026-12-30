// "Already in my plan" rules. Run: node --experimental-strip-types src/features/capture/planned.run.mts
import { registerHooks } from 'node:module';

// resolve the "@/..." alias and extension-less imports the app uses
registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith('@/')) return next(new URL(`../../${spec.slice(2)}.ts`, import.meta.url).href, ctx);
    if (spec.startsWith('.') && !/\.\w+$/.test(spec)) return next(`${spec}.ts`, ctx);
    return next(spec, ctx);
  },
});
const { suggestPlanned } = await import('./planned.ts');

const p: any = { payday: 15, bills: [{ id: 'b1', name: 'Mobile', amount: 60, dueDay: 22 }, { id: 'b2', name: 'Electricity', amount: 100, dueDay: 5 }], emis: [{ id: 'e1', name: 'Car loan', amount: 310.5, dueDay: 20 }] };
let fails = 0;
const check = (name: string, got: boolean, want: boolean) => {
  if (got !== want) fails++;
  console.log(`${got === want ? 'ok  ' : 'FAIL'} ${name}`);
};
const saver = { ...p, goals: [{ id: 'g', name: 'Road bike', amount: 500, saved: 0, targetDate: '2027-03-01', createdAt: '' }] };
check('buying what a goal saved for is planned', suggestPlanned(saver, 480, 'Bike World', 'Shopping'), true);
check('the same amount as a goal elsewhere counts toward today', suggestPlanned(saver, 500, 'Target', 'Shopping'), false);
check('same amount in Shopping counts toward today', suggestPlanned(p, 60, '', 'Shopping'), false);
check('same amount with another payee counts', suggestPlanned(p, 60, 'Nike', 'Shopping'), false);
check('same amount in Bills is planned', suggestPlanned(p, 60, '', 'Bills'), true);
check('same amount and name is planned', suggestPlanned(p, 60, 'T-Mobile', 'Other'), true);
check('a bill that is not in the plan counts', suggestPlanned(p, 200, 'Plumber', 'Bills'), false);
check('electricity that varies is planned', suggestPlanned(p, 121, 'Electricity board', 'Bills'), true);
check('one letter does not match a name', suggestPlanned(p, 60, 'M', 'Food'), false);
process.exit(fails ? 1 : 0);
