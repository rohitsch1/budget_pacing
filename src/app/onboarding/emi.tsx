import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Chip, T } from '@/components/ui';
import { emiMonthsLeft } from '@/domain/budget';
import { fmt } from '@/domain/money';
import { loanWords } from '@/domain/words';
import { type CardBalance, markAnswered, updateDraft, useDraft } from '@/features/onboarding/draft';
import { AddChip, Bubble, ItemEditor, NextButton, ObScaffold, Question, Reply, Segmented, SkipLink, useObFlow } from '@/features/onboarding/kit';
import { type Item, itemProblem, useItems } from '@/features/onboarding/items';
import { emiEndDate, onThe } from '@/features/onboarding/logic';
import { actions, getState, useStore } from '@/store';
import { C, F } from '@/theme/tokens';

interface Loan extends Item {
  monthsLeft: number | null;
  endDate?: string | null;
}

const KINDS_IN = ['Home loan', 'Car loan', 'Bike loan', 'Personal loan', 'Education loan', 'Card EMI', 'Other loan'];
const KINDS = ['Car loan', 'Student loan', 'Personal loan', 'Mortgage', 'Credit card payment', 'Buy now, pay later', 'Other loan'];
const CARD: { k: CardBalance; l: string }[] = [
  { k: 'full', l: 'No, I pay it in full' },
  { k: 'sometimes', l: 'Yes, sometimes' },
  { k: 'none', l: "I don't have a card" },
];

export default function Loans() {
  const profile = useStore((s) => s.profile);
  const draft = useDraft();
  const flow = useObFlow('/onboarding/routine');
  const cur = profile.currency;
  const w = loanWords(profile.region);
  const items = useItems<Loan>(
    () => getState().profile.emis.map((e) => ({ ...e, monthsLeft: emiMonthsLeft(e) })),
    true,
    (rows) =>
      actions.updateProfile({
        emis: rows.map(({ id, name, amount, dueDay, monthsLeft, endDate }) => ({
          id,
          name,
          amount,
          dueDay,
          monthsLeft: monthsLeft || null,
          // months left → the date of the last payment, so the loan stops counting once it's paid off
          endDate: monthsLeft ? emiEndDate(dueDay, monthsLeft) : monthsLeft === 0 ? endDate : null,
        })),
      }),
  );
  const { rows, open, setOpen, total } = items;
  const answered = flow.isEdit || draft.answered.includes('loans');
  const [has, setHas] = useState<'yes' | 'no' | null>(rows.length ? 'yes' : answered ? 'no' : null);

  const missing =
    has === null
      ? 'Choose yes or no to continue'
      : has === 'yes' && !rows.length
        ? 'Tap the loan you have, or choose No loans'
        : has === 'yes' && items.missing
          ? items.missing
          : !draft.cardBalance && !flow.isEdit
            ? 'One more: your credit card'
            : null;
  const loansDone = has === 'no' || (has === 'yes' && rows.length > 0 && !items.missing && open === null);

  const ending = rows
    .filter((x) => x.monthsLeft && x.monthsLeft <= 18 && !itemProblem(x, true))
    .sort((a, b) => (a.monthsLeft ?? 0) - (b.monthsLeft ?? 0))[0];

  return (
    <ObScaffold
      chapter="MONEY OUT"
      reveal={`${has}${rows.length}${loansDone || !!draft.cardBalance}`}
      right={flow.isEdit || has ? null : <SkipLink onPress={flow.skip} />}
      footer={
        <NextButton
          label={flow.label('Continue')}
          missing={missing}
          onPress={() => {
            if (has === 'no') actions.updateProfile({ emis: [] });
            markAnswered('loans');
            flow.go();
          }}
        />
      }>
      <Bubble>{`Do you repay any loans? ${profile.region === 'IN' ? 'EMIs' : 'Loan payments'} come first, so I'll keep them out of your spending money. No judgement here, most people have one.`}</Bubble>

      <Segmented
        options={[
          { key: 'yes', label: 'Yes, I do' },
          { key: 'no', label: 'No loans' },
        ]}
        value={has}
        onChange={setHas}
      />

      {has === 'yes' ? (
        <View style={{ gap: 10 }}>
          {rows.map((e) => (
            <View key={e.id} style={{ backgroundColor: C.white, borderWidth: 1, borderColor: open === e.id ? C.harbor : C.line, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 12 }}>
              {open === e.id ? (
                <ItemEditor
                  item={e}
                  currency={cur}
                  onPatch={(p) => items.patch(e.id, p)}
                  onRemove={() => items.remove(e.id)}
                  onDone={() => setOpen(null)}
                  extra={
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <T v="small" color={C.inkMuted} style={{ flex: 1 }}>
                        Months left (optional)
                      </T>
                      <TextInput
                        accessibilityLabel="Months left"
                        value={e.monthsLeft ? String(e.monthsLeft) : ''}
                        onChangeText={(t) => items.patch(e.id, { monthsLeft: Math.min(600, Number(t.replace(/[^0-9]/g, ''))) || null })}
                        keyboardType="number-pad"
                        returnKeyType="done"
                        maxLength={3}
                        placeholder="e.g. 24"
                        placeholderTextColor={C.inkDisabled}
                        style={{ width: 90, height: 44, borderRadius: 12, borderWidth: 1, borderColor: C.line, paddingHorizontal: 12, fontFamily: F.display, fontSize: 15, color: C.ink, backgroundColor: C.white }}
                      />
                    </View>
                  }
                />
              ) : (
                <Pressable accessibilityRole="button" accessibilityHint="Edit loan" onPress={() => setOpen(e.id)} style={{ gap: 6, minHeight: 44, justifyContent: 'center' }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                    <T v="bodySemi" style={{ flex: 1 }}>
                      {e.name || 'Loan'}
                    </T>
                    <T style={{ fontFamily: F.display, fontSize: 18 }}>{e.amount ? fmt(e.amount, cur) : '—'}</T>
                  </View>
                  <T v="caption" color={C.inkMuted}>
                    {itemProblem(e, true) ??
                      onThe(e.dueDay ?? 1) + (e.monthsLeft === 0 ? ' · paid off' : e.monthsLeft ? ` · ${e.monthsLeft} ${e.monthsLeft === 1 ? 'month' : 'months'} left` : '')}
                  </T>
                </Pressable>
              )}
            </View>
          ))}
          <T v="small" color={C.inkMuted}>
            {rows.length ? 'Any others?' : 'Which one? Tap to add it.'}
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {(profile.region === 'IN' ? KINDS_IN : KINDS).map((k) => (
              <AddChip key={k} label={k} onPress={() => items.add({ name: k === 'Other loan' ? '' : k, amount: null, dueDay: null, monthsLeft: null }, 'emi')} />
            ))}
          </View>
        </View>
      ) : null}

      {has === 'yes' && total > 0 && loansDone ? (
        <Reply k={`${total}-${ending?.id ?? ''}`}>
          {`${fmt(total, cur)} a month in ${w.many}. ${
            ending?.amount
              ? `Good news: “${ending.name}” ends in ${ending.monthsLeft} ${ending.monthsLeft === 1 ? 'month' : 'months'}, freeing up ${fmt(ending.amount, cur)} a month.`
              : 'I’ll set this aside before anything else.'
          }`}
        </Reply>
      ) : has === 'no' ? (
        <Reply k="none">No loans. That gives your daily number more room.</Reply>
      ) : null}

      {loansDone || draft.cardBalance ? (
        <View style={{ gap: 8 }}>
          <Question>Do you carry a credit card balance from month to month?</Question>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {CARD.map((c) => (
              <Chip key={c.k} label={c.l} selected={draft.cardBalance === c.k} onPress={() => updateDraft({ cardBalance: c.k })} />
            ))}
          </View>
          {draft.cardBalance === 'sometimes' ? (
            <T v="small" color={C.inkMuted}>
              {`Tip: choose “Yes, I do” above and add what you usually pay as a “${profile.region === 'IN' ? 'Card EMI' : 'Credit card payment'}”, so it's set aside like any other loan.`}
            </T>
          ) : null}
        </View>
      ) : null}
    </ObScaffold>
  );
}
