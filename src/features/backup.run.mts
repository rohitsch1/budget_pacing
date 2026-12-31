/**
 * Back up on one phone, restore on another: nothing may be lost or changed, and the daily number must be the same.
 * Run: node --experimental-strip-types src/features/backup.run.mts
 */
import { registerHooks } from 'node:module';
const stub = (code: string) => ({ url: `data:text/javascript,${encodeURIComponent(code)}`, shortCircuit: true });
registerHooks({
  resolve(spec, ctx, next) {
    // the phone's storage and pickers, replaced with a plain in-memory one
    if (spec === 'expo-sqlite/kv-store') return stub('const m=new Map();export default {getItemSync:k=>m.get(k)??null,setItemSync:(k,v)=>void m.set(k,v),removeItemSync:k=>void m.delete(k),getItem:async k=>m.get(k)??null,setItem:async(k,v)=>void m.set(k,v),removeItem:async k=>void m.delete(k)}');
    if (spec === 'expo-localization') return stub('export const getLocales=()=>[{regionCode:"US",currencyCode:"USD"}]');
    if (spec === 'react') return stub('export const useSyncExternalStore=(a,b)=>b()');
    if (spec === 'react-native') return stub('export const Alert={alert(){}};export const Platform={OS:"android"}');
    if (/^expo-/.test(spec)) return stub('export const File=class{};export const Paths={};export const getDocumentAsync=()=>{};export const shareAsync=()=>{};export const isAvailableAsync=()=>{}');
    if (spec.startsWith('@/')) {
      const base = new URL(`../${spec.slice(2)}`, import.meta.url).href;
      return next(spec === '@/store' ? `${base}/index.ts` : `${base}.ts`, ctx);
    }
    if (spec.startsWith('.') && !/\.\w+$/.test(spec)) return next(`${spec}.ts`, ctx);
    return next(spec, ctx);
  },
});
const { backupText, readBackup, applyBackup } = await import('./backup.ts');
const { actions, getState } = await import('@/store' as string);
const { dayPlan } = await import('../domain/budget.ts');
const { PEOPLE } = await import('../domain/people.mts');

// order of fields and empty ones (null) don't matter; every value at every depth does
const norm = (v: any): any =>
  Array.isArray(v) ? v.map(norm) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).filter((k) => v[k] != null).sort().map((k) => [k, norm(v[k])])) : v;
let fails = 0;
const check = (name: string, a: unknown, b: unknown) => {
  const [got, want] = [norm(a), norm(b)];
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fails++;
  if (!ok || name.startsWith('*')) console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `\n  got  ${JSON.stringify(got)?.slice(0, 300)}\n  want ${JSON.stringify(want)?.slice(0, 300)}`}`);
};

for (const { p: raw, from } of PEOPLE as any[]) {
  const { join: _j, typed: _t, gets: _g, ...p } = raw;
  actions.reset();
  actions.updateProfile(p);
  actions.completeOnboarding();
  for (let i = 0; i < 40; i++)
    actions.addEntry({ kind: i % 9 === 8 ? 'payback' : i % 13 === 12 ? 'income' : 'expense', amount: Math.round((3.17 + i * 7.31) * 100) / 100, currency: p.currency, category: i % 4 ? 'Food' : 'Tëst “quotes” 🍜', payee: i % 3 ? `Shop, ${i} & Co` : undefined, note: i % 5 ? undefined : 'line one\nline two', source: 'manual', at: `${from}T${String(i % 24).padStart(2, '0')}:05:00`, countsToBudget: i % 7 !== 0 });
  const before = getState();
  const text = backupText();
  const plan = dayPlan(before.profile, before.entries, from);
  actions.reset(); // the new phone
  check(`${p.name}: new phone starts empty`, getState().entries.length, 0);
  applyBackup(readBackup(text));
  const after = getState();
  check(`${p.name}: every entry`, after.entries, before.entries);
  check(`${p.name}: whole plan`, after.profile, before.profile);
  check(`${p.name}: same number`, dayPlan(after.profile, after.entries, from), plan);
  check(`${p.name}: counted as backed up`, after.backup?.entries, 40);
}
check(`* ${(PEOPLE as any[]).length} people restored on a new phone with nothing lost`, fails, 0);
for (const [name, bad] of [['* a photo or other file', 'not json'], ['* another app’s file', '{"app":"other","entries":[]}'], ['* an empty file', '']] as const) {
  let said = '';
  const keep = getState().entries.length;
  try { applyBackup(readBackup(bad)); } catch (e) { said = (e as Error).message; }
  check(`${name} is refused and nothing is lost`, [!!said, getState().entries.length], [true, keep]);
}
process.exit(fails ? 1 : 0);
