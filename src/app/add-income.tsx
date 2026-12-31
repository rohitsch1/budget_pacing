/** Log money that has arrived. It is shared out over the days left until payday. */
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { DateTimeField } from '@/components/DateTimeField';
import { Button, Header, Screen, T } from '@/components/ui';
import { showUndo } from '@/components/undo';
import { dayPlan } from '@/domain/budget';
import { fmt } from '@/domain/money';
import { impactOf, localNowISO } from '@/features/capture/pipeline';
import { goHome } from '@/features/capture/ui';
import { useLeaveGuard } from '@/features/core/useLeaveGuard';
import { AmountInput } from '@/features/onboarding/kit';
import { actions, getState, useStore } from '@/store';
import { C, F } from '@/theme/tokens';

export default function AddIncome() {
  const profile = useStore((s) => s.profile);
  const cur = profile.currency;
  const [amount, setAmount] = useState<number | null>(null);
  const [from, setFrom] = useState('');
  const [at, setAt] = useState(localNowISO);
  const { before, after } = impactOf(amount ? { kind: 'income', amount, at, countsToBudget: true } : null);
  const earlier = !!amount && at.slice(0, 10) < before.cycle.start;
  const missing = after.remaining < 0 ? -after.remaining : 0;

  const add = () => {
    if (!amount) return;
    const e = actions.addEntry({ kind: 'income', amount, currency: cur, category: 'Income', payee: from.trim() || undefined, source: 'manual', at, countsToBudget: true });
    const s = getState();
    showUndo(`Added ${fmt(amount, cur)} · today's limit is ${fmt(dayPlan(s.profile, s.entries).limit, cur)}`, () => actions.deleteEntry(e.id));
  };
  const release = useLeaveGuard(() => !!amount, add);
  const save = () => {
    release();
    add();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    if (router.canGoBack()) router.back();
    else goHome();
  };

  return (
    <Screen scroll footer={<Button label={amount ? `Add ${fmt(amount, cur)}` : 'Enter an amount'} disabled={!amount} onPress={save} />}>
      <Header close title="Add money received" />
      <AmountInput size="lg" autoFocus label="Amount received" value={amount} onChange={setAmount} currency={cur} />
      <View style={{ gap: 6 }}>
        <T v="bodySemi" style={{ fontSize: 14 }}>
          Who from? (optional)
        </T>
        <TextInput
          value={from}
          onChangeText={setFrom}
          maxLength={60}
          accessibilityLabel="Who from"
          placeholder="Client, employer, tips…"
          placeholderTextColor={C.inkFaint}
          returnKeyType="done"
          style={{ height: 48, paddingHorizontal: 14, borderRadius: 14, backgroundColor: C.white, borderWidth: 1, borderColor: C.field, fontFamily: F.body, fontSize: 15, color: C.ink }}
        />
      </View>
      <View style={{ gap: 6 }}>
        <T v="bodySemi" style={{ fontSize: 14 }}>
          When did it arrive?
        </T>
        <DateTimeField value={at} onChange={setAt} />
      </View>
      {amount ? (
        <View style={{ backgroundColor: C.mintSoft, borderRadius: 16, padding: 14, gap: 4 }}>
          <T v="bodySemi">{earlier ? 'Belongs to an earlier cycle' : missing ? `Still ${fmt(missing, cur)} short of what's set aside` : `Today's limit: ${fmt(before.limit, cur)} → ${fmt(after.limit, cur)}`}</T>
          <T v="small" color={C.inkMuted} style={{ lineHeight: 20 }}>
            {earlier
              ? 'It arrived before this cycle started, so today stays the same.'
              : missing
                ? 'Bills, loans, savings and goals are covered first. After that, everything goes to your daily number.'
                : `Shared over the ${after.daysLeft} ${after.daysLeft === 1 ? 'day' : 'days'} until payday.`}
          </T>
        </View>
      ) : null}
      {profile.receivedFrom ? null : (
        <T v="caption" color={C.inkMuted} style={{ lineHeight: 18 }}>
          Only add money that isn&apos;t in your plan already. Your usual pay is counted for you.
        </T>
      )}
    </Screen>
  );
}
