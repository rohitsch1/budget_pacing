import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Chip, T } from '@/components/ui';
import { addDays, cents, nextPayday, paydaysOk, paysPerMonth, prettyDate, todayISO } from '@/domain/budget';
import type { PayFrequency, Weekday } from '@/domain/types';
import { type WorkType, markAnswered, updateDraft, useDraft } from '@/features/onboarding/draft';
import { Bubble, DueDayInput, NextButton, ObScaffold, Question, Reply, WeekdayToggles, useObFlow } from '@/features/onboarding/kit';
import { DateField } from '@/features/onboarding/time';
import { describeWorkDays, ordinal } from '@/features/onboarding/logic';
import { actions, useStore } from '@/store';
import { C, F } from '@/theme/tokens';

const TYPES: { id: WorkType; n: string; s: string; r: string }[] = [
  { id: 'sal', n: 'Salaried', s: 'Regular paycheck', r: 'Salaried, steady pay. I’ll plan from one payday to the next.' },
  { id: 'free', n: 'Freelancer', s: 'Project payments', r: 'Freelance income comes in waves. On the next screen, switch on “My income changes month to month” and I’ll plan on a lower month and treat extra as a bonus.' },
  { id: 'self', n: 'Self-employed', s: 'Professional, contractor', r: 'I’ll help you pay yourself a steady “salary” from what comes in.' },
  { id: 'biz', n: 'Business owner', s: 'Shop, firm, startup', r: 'We’ll only count what you take home from the business, not its turnover.' },
  { id: 'other', n: 'Something else', s: 'Student, retired, mixed', r: 'No problem. We’ll build it from whatever actually comes in.' },
];

const FREQS: { key: PayFrequency; label: string }[] = [
  { key: 'monthly', label: 'Monthly' },
  { key: 'twicemonthly', label: 'Twice a month' },
  { key: 'fortnightly', label: 'Every 2 weeks' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'fourweekly', label: 'Every 4 weeks' },
];
/** Which answer a schedule needs: one date in the month, two, or any payday to count from. */
const asks = (f: PayFrequency) => (f === 'monthly' || f === 'twicemonthly' ? f : 'anchor');
const CYCLE_WORDS: Partial<Record<PayFrequency, string>> = { weekly: 'week to week', fortnightly: 'in two-week cycles', fourweekly: 'in four-week cycles' };

const MON_FRI: Weekday[] = [1, 2, 3, 4, 5];
const MON_SAT: Weekday[] = [1, 2, 3, 4, 5, 6];
const same = (a: Weekday[], b: Weekday[]) => a.length === b.length && b.every((d) => a.includes(d));

export default function Pay() {
  const profile = useStore((s) => s.profile);
  const draft = useDraft();
  const flow = useObFlow('/onboarding/income');
  const payday = profile.payday;
  const got = (k: string) => flow.isEdit || draft.answered.includes(k);
  const typed = !!draft.workType || flow.isEdit;
  const freqSet = got('freq');
  const paySet = got('payday');
  const [other, setOther] = useState(paySet && payday !== 1 && payday < 31);
  const second = profile.payday2 ?? null;
  const pair = payday === 1 && second === 15 ? 'a' : payday === 15 && second === 31 ? 'b' : 'c';
  const [otherPair, setOtherPair] = useState(paySet && second !== null && pair === 'c');
  const sel = TYPES.find((t) => t.id === draft.workType);

  const freq: PayFrequency = profile.payFrequency ?? 'monthly';
  const today = todayISO();

  // Only the explicit income toggle (next screen) sets irregularIncome.
  const pickType = (t: WorkType) => updateDraft({ workType: t });
  const setFreq = (f: PayFrequency) => {
    // A monthly date says nothing about a two-weekly one, so the payday is asked again.
    if (freqSet && !flow.isEdit && asks(freq) !== asks(f)) updateDraft({ answered: draft.answered.filter((k) => k !== 'payday') });
    markAnswered('freq');
    // Between paycheck schedules the paycheck stays what was typed. A monthly figure is a monthly figure, so it is kept.
    const scale = freq === 'monthly' || f === 'monthly' ? 1 : paysPerMonth({ payFrequency: f }) / paysPerMonth(profile);
    actions.updateProfile({ payFrequency: f, incomes: profile.incomes.map((x) => (x.id === 'inc_salary' ? { ...x, amount: cents(x.amount * scale) } : x)) });
  };
  const setPayday = (d: number) => {
    markAnswered('payday');
    actions.updateProfile({ payday: d, incomes: profile.incomes.map((x) => (x.id === 'inc_salary' ? { ...x, dueDay: d } : x)) });
  };
  const setPair = (a: number | null, b: number | null) => {
    if (a) setPayday(a);
    actions.updateProfile({ payday2: b ?? undefined });
  };
  const tooClose = freq === 'twicemonthly' && paySet && second !== null && !paydaysOk(payday, second);
  const needAnchor = asks(freq) === 'anchor' ? !profile.payAnchor : freq === 'twicemonthly' && (second === null || tooClose);
  const missing = !typed
    ? 'Pick the kind of work you do'
    : !freqSet
      ? 'Pick how often you are paid'
      : !paySet || needAnchor
        ? tooClose
          ? 'Pick two paydays at least 5 days apart'
          : freq === 'twicemonthly'
            ? 'Pick both paydays'
            : 'Pick your payday'
        : null;
  const daysMode = same(profile.workDays, MON_FRI) ? 'fri' : same(profile.workDays, MON_SAT) ? 'sat' : 'custom';

  return (
    <ObScaffold chapter="MONEY IN" reveal={`${typed}${freqSet}${paySet && !needAnchor}${other}`} footer={<NextButton label={flow.label('Continue')} missing={missing} onPress={flow.go} />}>
      <Bubble>Let&apos;s talk about money coming in. What kind of work do you do? It changes how steady I assume your income is.</Bubble>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {TYPES.map((t) => {
          const on = t.id === draft.workType;
          return (
            <Pressable
              key={t.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => pickType(t.id)}
              style={({ pressed }) => ({
                width: '48.5%',
                minHeight: 64,
                paddingHorizontal: 14,
                paddingVertical: 12,
                borderRadius: 16,
                borderWidth: 1.5,
                borderColor: on ? C.harbor : C.chipLine,
                backgroundColor: on ? '#E6F6EE' : C.white,
                gap: 2,
                transform: [{ scale: pressed ? 0.98 : 1 }],
              })}>
              <T v="bodySemi">{t.n}</T>
              <T v="caption" color={C.inkMuted}>
                {t.s}
              </T>
            </Pressable>
          );
        })}
      </View>

      {sel ? <Reply k={sel.id}>{sel.r}</Reply> : null}

      {typed ? <View style={{ gap: 8 }}>
        <Question>How often are you paid?</Question>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {FREQS.map((f) => (
            <Chip key={f.key} label={f.label} selected={freqSet && freq === f.key} onPress={() => setFreq(f.key)} />
          ))}
        </View>
      </View> : null}

      {!typed || !freqSet ? null : freq === 'monthly' ? (
        <View style={{ gap: 8 }}>
          <Question>When does your main pay land?</Question>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Chip label="On the 1st" selected={paySet && !other && payday === 1} onPress={() => { setOther(false); setPayday(1); }} />
            <Chip
              label={other && paySet ? `On the ${ordinal(payday)}` : 'Another date'}
              selected={other}
              onPress={() => setOther(true)}
            />
            <Chip label="Last day of the month" selected={paySet && !other && payday >= 31} onPress={() => { setOther(false); setPayday(31); }} />
          </View>
          {other ? (
            <View style={{ backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 14, padding: 12 }}>
              <DueDayInput label="Payday" value={paySet ? payday : null} onChange={setPayday} />
            </View>
          ) : null}
          <T v="small" color={C.inkMuted}>
            So your budget runs from one payday to the next, not by calendar month. If it moves for a holiday, you can change it later.
          </T>
        </View>
      ) : freq === 'twicemonthly' ? (
        <View style={{ gap: 8 }}>
          <Question>Which two days does your pay land?</Question>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Chip label="1st and 15th" selected={paySet && !otherPair && pair === 'a'} onPress={() => { setOtherPair(false); setPair(1, 15); }} />
            <Chip label="15th and last day" selected={paySet && !otherPair && pair === 'b'} onPress={() => { setOtherPair(false); setPair(15, 31); }} />
            <Chip label="Other days" selected={otherPair} onPress={() => setOtherPair(true)} />
          </View>
          {otherPair ? (
            <View style={{ backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 14, padding: 12, gap: 8 }}>
              <DueDayInput label="First payday" value={paySet ? payday : null} onChange={setPayday} />
              {paySet ? <DueDayInput label="Second payday" value={second} onChange={(d) => setPair(null, d)} /> : null}
            </View>
          ) : null}
          <T v="small" color={C.inkMuted}>
            {`Your budget runs from one payday to the next.${paySet && !needAnchor ? ` Next payday: ${prettyDate(nextPayday(profile, today))}.` : ''}`}
          </T>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          <Question>When was your last payday (or when is the next one)?</Question>
          <DateField
            label="A payday"
            value={paySet ? profile.payAnchor : null}
            onChange={(iso) => {
              markAnswered('payday');
              actions.updateProfile({ payAnchor: iso });
            }}
            minimumDate={addDays(today, -60)}
            maximumDate={addDays(today, 60)}
          />
          <T v="small" color={C.inkMuted}>
            {`Your budget runs ${CYCLE_WORDS[freq]}, from one payday to the next.${paySet && profile.payAnchor ? ` Next payday: ${prettyDate(nextPayday(profile, today))}.` : ''}`}
          </T>
        </View>
      )}

      {typed && freqSet && paySet && !needAnchor ? <View style={{ gap: 8 }}>
        <Question>Which days do you usually work?</Question>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip label="Mon – Fri" selected={daysMode === 'fri'} onPress={() => actions.updateProfile({ workDays: MON_FRI })} />
          <Chip label="Mon – Sat" selected={daysMode === 'sat'} onPress={() => actions.updateProfile({ workDays: MON_SAT })} />
        </View>
        <WeekdayToggles value={profile.workDays} onChange={(v) => actions.updateProfile({ workDays: v })} />
        <T v="small" color={C.inkMuted} style={{ fontFamily: F.body }}>
          {daysMode === 'custom'
            ? `Working ${describeWorkDays(profile.workDays)}. Shifts change? Pick your usual pattern; you can change it any time.`
            : 'Days off usually cost a bit more, so I give them a bigger share. Tap a day to change it.'}
        </T>
      </View> : null}
    </ObScaffold>
  );
}
