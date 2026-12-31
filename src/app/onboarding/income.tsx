import { Pressable, View } from 'react-native';

import { T } from '@/components/ui';
import { cents, paysPerMonth } from '@/domain/budget';
import { fmt } from '@/domain/money';
import type { PayFrequency, Recurring } from '@/domain/types';
import { markAnswered, useDraft } from '@/features/onboarding/draft';
import { type Item, itemProblem, useItems } from '@/features/onboarding/items';
import { AddChip, AmountInput, Bubble, ItemEditor, ListCard, NextButton, ObScaffold, Reply, Toggle, useObFlow } from '@/features/onboarding/kit';
import { frequencyLabel, onThe, ordinal, planTotals, sumAmounts } from '@/features/onboarding/logic';
import { actions, getState, useStore } from '@/store';
import { C, F } from '@/theme/tokens';

const SALARY_ID = 'inc_salary';
const WHY: Partial<Record<PayFrequency, string>> = {
  weekly: 'because most months hold more than 4 paydays',
  fortnightly: 'because some months hold 3 paydays',
  fourweekly: 'because you get 13 paydays a year',
  twicemonthly: 'which is two paychecks',
};
const SUGGEST = ['Freelance', 'Business', 'Interest / dividends', 'Family support', 'Rent received', 'Other'];

export default function Income() {
  const profile = useStore((s) => s.profile);
  const flow = useObFlow('/onboarding/milestone');
  const cur = profile.currency;

  const salary = profile.incomes.find((x) => x.id === SALARY_ID);
  const draft = useDraft();
  const mainName = !draft.workType || draft.workType === 'sal' ? 'Salary' : 'Main income';
  const salaryDone = flow.isEdit || draft.answered.includes('salary');
  const main = () => getState().profile.incomes.filter((x) => x.id === SALARY_ID);
  const monthly = (profile.payFrequency ?? 'monthly') === 'monthly';
  const perMonth = paysPerMonth(profile); // the paycheck is what people know; the plan keeps a monthly figure
  const paycheck = salary?.amount ? cents(salary.amount / perMonth) : null;
  const items = useItems<Item>(
    () => profile.incomes.filter((x) => x.id !== SALARY_ID),
    monthly,
    (rows) => actions.updateProfile({ incomes: [...main(), ...rows] }),
  );
  const others = items.rows;
  const total = sumAmounts(profile.incomes);
  const t = planTotals(profile);
  const salaryMeta = monthly
    ? `Per month · on the ${ordinal(Math.min(profile.payday, 31))} · ${profile.irregularIncome ? 'varies' : 'fixed'}`
    : `Each paycheck · ${frequencyLabel(profile).toLowerCase()} · ${profile.irregularIncome ? 'varies' : 'fixed'}`;

  const setSalary = (amount: number | null) => {
    const s: Recurring = { id: SALARY_ID, name: mainName, amount: cents((amount ?? 0) * perMonth), dueDay: profile.payday };
    actions.updateProfile({ incomes: [...(amount ? [s] : []), ...profile.incomes.filter((x) => x.id !== SALARY_ID)] });
  };
  const add = (name: string) => items.add({ name: name === 'Other' ? '' : name, amount: null, dueDay: null }, 'inc');

  return (
    <ObScaffold
      chapter="MONEY IN"
      reveal={salaryDone ? `more-${others.length}` : 'salary'}
      footer={
        <>
          <View style={{ backgroundColor: C.harbor, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="small" color={C.onDarkMuted}>
                {t.irregularBuffer > 0 ? 'Planning on, per month' : 'Your monthly take-home'}
              </T>
              {t.irregularBuffer > 0 ? (
                <T v="caption" color={C.onDarkMuted}>
                  {`${fmt(t.irregularBuffer, cur)} kept as a buffer`}
                </T>
              ) : null}
            </View>
            <T color={C.mint} style={{ fontFamily: F.display, fontSize: 24 }}>
              {fmt(monthly ? (t.irregularBuffer > 0 ? t.income : total) : Math.round(t.irregularBuffer > 0 ? t.income : total), cur)}
            </T>
          </View>
          <NextButton
            label={flow.label('Continue')}
            missing={total <= 0 ? 'Enter what you take home to continue' : items.missing}
            onPress={() => {
              if (salaryDone) return flow.go();
              markAnswered('salary');
            }}
          />
        </>
      }>
      <Bubble>
        {monthly
          ? 'How much reaches your account each month? Use take-home pay, after tax and deductions, the amount you actually see.'
          : 'How much reaches your account each payday? Use take-home pay, after tax and deductions, the amount you actually see.'}
      </Bubble>

      <View style={{ backgroundColor: C.white, borderWidth: 1.5, borderColor: C.harbor, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 14, gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <T v="bodySemi">{mainName}</T>
          <T v="caption" color={C.inkMuted}>
            {salaryMeta}
          </T>
        </View>
        <AmountInput size="lg" label={`${mainName} per ${monthly ? 'month' : 'paycheck'}`} value={paycheck} onChange={setSalary} onDone={() => { if (salary?.amount) markAnswered('salary'); }} currency={cur} />
        <T v="caption" color={C.inkMuted}>
          {profile.region === 'IN' ? 'Not sure? Check your last salary credit message.' : 'Not sure? Check your last pay stub or bank deposit.'}
        </T>
        {!monthly && paycheck && salary && WHY[profile.payFrequency ?? 'monthly'] ? (
          <T v="caption" color={C.inkMuted}>
            {`That's about ${fmt(Math.round(salary.amount), cur)} in an average month, ${WHY[profile.payFrequency ?? 'monthly']}.`}
          </T>
        ) : null}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10 }}>
        <View style={{ flex: 1, gap: 1 }}>
          <T v="bodySemi" style={{ fontSize: 14 }}>
            My income changes month to month
          </T>
          <T v="caption" color={C.inkMuted}>
            Freelance, tips, shifts or commission
          </T>
        </View>
        <Toggle label="Income changes month to month" on={profile.irregularIncome} onChange={(v) => {
          if (!v) actions.setPlanOnReceived(false);
          actions.updateProfile({ irregularIncome: v });
        }} />
      </View>
      {profile.irregularIncome ? (
        <View accessibilityRole="radiogroup" accessibilityLabel="How to plan" style={{ gap: 8 }}>
          {[
            { on: !profile.receivedFrom, t: 'Plan on a lower, typical month', s: 'Uses 85% of the amount above. Your number is steady.', pick: () => actions.setPlanOnReceived(false) },
            { on: !!profile.receivedFrom, t: 'Plan only on money that has arrived', s: 'You add each payment when it comes in. Bills are covered first, then your number goes up.', pick: () => actions.setPlanOnReceived(true) },
          ].map((o) => (
            <Pressable
              key={o.t}
              accessibilityRole="radio"
              accessibilityState={{ checked: o.on }}
              onPress={o.pick}
              style={{ backgroundColor: o.on ? C.mintSoft : C.white, borderWidth: 1.5, borderColor: o.on ? C.harbor : C.line, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, gap: 2 }}>
              <T v="bodySemi" style={{ fontSize: 14 }}>
                {o.t}
              </T>
              <T v="caption" color={C.inkMuted}>
                {o.s}
              </T>
            </Pressable>
          ))}
        </View>
      ) : null}
      {profile.irregularIncome ? (
        <Reply k={`irr-${t.income}-${!!profile.receivedFrom}`}>
          {profile.receivedFrom
            ? 'Good. Enter a typical amount above so I can check the plan adds up, but your daily number will only use money you have added.'
            : total > 0
            ? `Planning on ${fmt(t.income, cur)} a month, ${fmt(t.irregularBuffer, cur)} kept as a buffer for slower months. Anything above that is a bonus, not a reason to spend more.`
            : 'Good call. I’ll plan on 85% of what you enter, so a slower month doesn’t catch you out.'}
        </Reply>
      ) : null}

      {salaryDone ? <Bubble delay={0}>Anything else coming in? Tap what applies, or continue if that&apos;s all.</Bubble> : null}

      {salaryDone && others.length ? (
        <ListCard>
          {others.map((x, i) => (
            <View key={x.id} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: C.lineSoft }}>
              {items.open === x.id ? (
                <ItemEditor
                  item={x}
                  currency={cur}
                  dueLabel="Arrives"
                  needDue={monthly}
                  onPatch={(p) => items.patch(x.id, p)}
                  onRemove={() => items.remove(x.id)}
                  onDone={() => items.setOpen(null)}
                />
              ) : (
                <Pressable accessibilityRole="button" accessibilityHint="Edit" onPress={() => items.setOpen(x.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, paddingVertical: 8 }}>
                  <View style={{ flex: 1, gap: 1 }}>
                    <T v="bodySemi" style={{ fontSize: 14 }}>
                      {x.name || 'Other income'}
                    </T>
                    <T v="caption" color={C.inkMuted}>
                      {itemProblem(x, monthly) ?? (monthly && x.dueDay ? `Per month · ${onThe(x.dueDay).toLowerCase()}` : 'Per month')}
                    </T>
                  </View>
                  <T style={{ fontFamily: F.display, fontSize: 17 }}>{x.amount ? fmt(x.amount, cur) : '—'}</T>
                </Pressable>
              )}
            </View>
          ))}
        </ListCard>
      ) : null}

      {salaryDone ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {SUGGEST.filter((n) => n === 'Other' || !others.some((o) => o.name === n)).map((n) => (
          <AddChip key={n} label={n} onPress={() => add(n)} />
        ))}
      </View> : null}
    </ObScaffold>
  );
}
