import { type Href, router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Button, Icon, T } from '@/components/ui';
import { dayPlan, startFrom, withJoinStart, planTotals } from '@/domain/budget';
import { fmt } from '@/domain/money';
import { useDraft } from '@/features/onboarding/draft';
import { loanWords } from '@/domain/words';
import { ObScaffold } from '@/features/onboarding/kit';
import { onThe, stillDueThisCycle, sumAmounts } from '@/features/onboarding/logic';
import { actions, useStore } from '@/store';
import { C, F } from '@/theme/tokens';

function edit(path: string) {
  router.push({ pathname: path, params: { edit: '1' } } as Href);
}

const list = (xs: string[], fallback: string) => (xs.length ? xs.slice(0, 4).join(', ') + (xs.length > 4 ? '…' : '') : fallback);

export default function Summary() {
  const profile = useStore((s) => s.profile);
  const entries = useStore((s) => s.entries);
  const draft = useDraft();
  const cur = profile.currency;
  const t = planTotals(profile);
  const plan = dayPlan(withJoinStart(profile), entries);
  const first = profile.name.trim().split(/\s+/)[0];

  const w = loanWords(profile.region);
  const rent = profile.bills.filter((b) => b.name === 'Rent');
  const otherBills = profile.bills.filter((b) => b.name !== 'Rent');
  const rentAmt = sumAmounts(rent);
  const billsAmt = sumAmounts(otherBills);

  const rows = [
    { n: 'Income', s: t.irregularBuffer > 0 ? `${fmt(t.irregularBuffer, cur)} kept back as a buffer` : list(profile.incomes.map((i) => i.name || 'Other'), 'Add what comes in'), a: fmt(t.income, cur), v: 0, c: C.harbor, to: '/onboarding/income' },
    { n: w.title, s: list(profile.emis.map((e) => `${e.name || 'Loan'} ${fmt(e.amount, cur)}`), 'No loans'), a: fmt(-t.emis, cur), v: t.emis, c: C.inkMuted, to: '/onboarding/emi' },
    ...(rentAmt ? [{ n: 'Rent', s: `Due ${onThe(rent[0].dueDay).toLowerCase()}`, a: fmt(-rentAmt, cur), v: rentAmt, c: C.inkFaint, to: '/onboarding/bills' }] : []),
    { n: rentAmt ? 'Bills' : 'Rent & bills', s: list(otherBills.map((b) => b.name), 'None added'), a: fmt(-billsAmt, cur), v: billsAmt, c: '#8FA0A3', to: '/onboarding/bills' },
    { n: 'Routine', s: list(profile.routineItems.map((r) => r.name), 'None added'), a: fmt(-t.routine, cur), v: t.routine, c: '#BCC8C9', to: '/onboarding/routine' },
    { n: 'Savings', s: t.savings ? 'Moved out on payday' : 'Not yet', a: fmt(-t.savings, cur), v: t.savings, c: C.link, to: '/onboarding/savings' },
  ];
  const segs = [...rows.slice(1).map((r) => ({ v: r.v, c: r.c })), { v: Math.max(0, t.flexible), c: C.mint }].filter((x) => x.v > 0);

  const usualWork = draft.usualWorkDay ?? 0;
  const usualOff = draft.usualDayOff ?? Math.round(usualWork * profile.weekendWeight);
  const usualCost = plan.workDaysLeft * usualWork + plan.weekendDaysLeft * usualOff + plan.extrasReserved;
  const known = !!(draft.usualWorkDay || draft.usualDayOff);
  const room = plan.remaining - usualCost;
  // Check the plan against the money the user says they really have until payday.
  const inHand = (draft.bank ?? 0) + (draft.cash ?? 0);
  const owe = (profile.debts ?? []).filter((d) => d.dir === 'owe').reduce((a, d) => a + d.amount, 0);
  const stillDue = stillDueThisCycle(profile, plan.date) + owe;
  const reallyLeft = Math.max(0, inHand - stillDue);
  const short = (draft.bank != null || draft.cash != null) && t.flexible > 0 && reallyLeft < Math.floor(plan.remaining);
  const useReal = () => actions.updateProfile({ start: startFrom(reallyLeft, entries, plan.date) });
  const extrasNames = [...new Set(profile.dayExtras.map((x) => x.label))];
  const usualPhrase = `Your usual days${extrasNames.length ? ` plus ${extrasNames.join(', ')}` : ''}`;

  return (
    <ObScaffold
      gap={16}
      right={null}
      chapter={first ? `YOUR PLAN, ${first.toUpperCase()}` : 'YOUR PLAN'}
      footer={<Button label={t.income <= 0 ? 'Add your income first' : t.flexible > 0 ? 'Looks right, start' : 'Start with this plan anyway'} disabled={t.income <= 0} onPress={() => router.push('/onboarding/reminders')} />}>
      <View style={{ gap: 4 }}>
        <T v="small" color={C.inkMuted} style={{ fontFamily: F.bodySemi }}>
          {`Here's where ${fmt(Math.round(t.income), cur)} a month goes`}
        </T>
        <View accessibilityRole="image" accessibilityLabel="Split of monthly income" style={{ flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', gap: 2, marginTop: 6 }}>
          {segs.length ? segs.map((x, i) => <View key={i} style={{ flex: x.v, backgroundColor: x.c }} />) : <View style={{ flex: 1, backgroundColor: C.line }} />}
        </View>
      </View>

      <View style={{ backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 4 }}>
        {rows.map((r, i) => (
          <View key={r.n} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, borderTopWidth: i ? 1 : 0, borderTopColor: C.lineSoft }}>
            <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: r.c }} />
            <View style={{ flex: 1, paddingVertical: 6, gap: 1 }}>
              <T v="body" style={{ fontFamily: F.bodyMed }}>
                {r.n}
              </T>
              <T v="caption" color={C.inkMuted} numberOfLines={1}>
                {r.s}
              </T>
            </View>
            <T style={{ fontFamily: F.display, fontSize: 16 }}>{r.a}</T>
            <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${r.n}`} hitSlop={4} onPress={() => edit(r.to)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="edit" size={16} color={C.inkMuted} />
            </Pressable>
          </View>
        ))}
      </View>

      {short ? (
        <View style={{ backgroundColor: C.amberSoft, borderRadius: 20, padding: 16, gap: 10 }}>
          <T v="bodySemi" color={C.amberInk}>
            You have less than this plan expects
          </T>
          <T v="small" color={C.amberInk} style={{ lineHeight: 20 }}>
            {`You have ${fmt(inHand, cur)} now and ${fmt(stillDue, cur)} still due before payday, which leaves ${fmt(reallyLeft, cur)} to spend. The plan below counts on ${fmt(plan.remaining, cur)}.`}
          </T>
          <Button small label={`Use ${fmt(reallyLeft, cur)} until payday`} onPress={useReal} />
          <T v="caption" color={C.amberInk}>
            More money coming in before then? Keep the plan as it is.
          </T>
        </View>
      ) : null}

      {plan.received !== null && t.flexible > 0 ? (
        <View style={{ backgroundColor: C.harbor, borderRadius: 24, padding: 18, gap: 8 }}>
          <T v="bodySemi" color={C.onDark}>
            Your number starts when money comes in
          </T>
          <T v="small" color={C.onDarkMuted} style={{ lineHeight: 20 }}>
            {`Add each payment as it arrives. The first ${fmt(plan.setAside, cur)} this cycle covers bills, loans, savings and goals, and everything after that is yours to spend until payday.${reallyLeft > 0 ? ` You also said you have ${fmt(inHand, cur)} now, which leaves ${fmt(reallyLeft, cur)} after what is still due.` : ''}`}
          </T>
          {reallyLeft > 0 ? <Button small kind="mint" label={`Start with ${fmt(reallyLeft, cur)}`} onPress={useReal} /> : null}
        </View>
      ) : t.flexible > 0 ? (
        <View style={{ backgroundColor: C.harbor, borderRadius: 24, padding: 18, gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
            <T v="label" color={C.onDarkMuted} style={{ letterSpacing: 0.6, flexShrink: 1 }}>
              FREE TO SPEND A MONTH
            </T>
            <T color={C.mint} style={{ fontFamily: F.display, fontSize: 28 }}>
              {fmt(Math.round(t.flexible), cur)}
            </T>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[
              ['Work day', plan.perWorkDay],
              ['Day off', plan.perWeekendDay],
            ].map(([l, v]) => (
              <View key={l} style={{ flex: 1, backgroundColor: C.harborMid, borderRadius: 14, padding: 12, gap: 2 }}>
                <T v="caption" color={C.onDarkMuted}>
                  {l}
                </T>
                <T color={C.onDark} style={{ fontFamily: F.display, fontSize: 20 }}>
                  {fmt(v as number, cur)}
                </T>
              </View>
            ))}
          </View>
          <T v="caption" color={C.onDarkMuted} style={{ lineHeight: 18 }}>
            {!known
              ? `That's what is safe to spend each day until payday, once everything above is set aside.`
              : room >= 0
              ? `${usualPhrase} cost ${fmt(usualCost, cur)} until payday, so you have ${fmt(room, cur)} of breathing room this cycle.`
              : `${usualPhrase} cost ${fmt(usualCost, cur)} until payday, about ${fmt(-room, cur)} more than you have. Small trims add up, and I'll show you where.`}
          </T>
        </View>
      ) : (
        <View style={{ backgroundColor: C.coralSoft, borderRadius: 20, padding: 16, gap: 6 }}>
          <T v="bodySemi" color={C.coralInk}>
            {t.income <= 0 ? 'Add your income to see your daily number' : t.flexible < 0 ? `Your plan is ${fmt(-t.flexible, cur)} over each month` : 'Your plan leaves nothing to spend'}
          </T>
          <T v="small" color={C.ink}>
            {t.income <= 0 ? 'Tap the pencil next to Income and enter what you take home each month.' : `Bills, ${w.many}, routine and savings ${t.flexible < 0 ? 'add up to more than comes in' : 'use up everything that comes in'}, so your daily number will be ${fmt(0, cur)}. Tap the pencil next to any line to change it.`}
          </T>
        </View>
      )}
    </ObScaffold>
  );
}
