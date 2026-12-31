import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, View } from 'react-native';

import { Button, Icon, Pill, Screen, T } from '@/components/ui';
import { prettyDate, toISODate } from '@/domain/budget';
import { buy, loadOffers, manage, restore, STORE_NAME } from '@/features/plus/billing';
import { buyLabel, terms, trialName, type PlanOffer } from '@/features/plus/logic';
import { usePlus, type PlusState } from '@/features/plus/state';
import { C, F, R } from '@/theme/tokens';

/** Everything listed here exists in the app today. Keep in step with the `requirePlus` checks. */
const PERKS = [
  { t: 'Goals and planned purchases', s: 'Daysure sets a little aside each month so they are ready on time' },
  { t: 'Insights for past cycles', s: 'Look back and see what changed from one payday to the next' },
  { t: 'Your own categories', s: 'Pets, kids, gifts: sort spending the way you think about it' },
  { t: 'Spreadsheet export', s: 'Take every spend to Excel or Google Sheets as a CSV file' },
];

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function Paywall() {
  const plus = usePlus();
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | 'buy' | 'restore'>(null);
  const selling = plus.status === 'free' || plus.status === 'checking';
  const plan = plus.offers?.find((o) => o.id === picked) ?? plus.offers?.[0] ?? null;

  useEffect(() => {
    if (selling) void loadOffers();
  }, [selling]);

  const onBuy = async () => {
    if (!plan || busy) return;
    setBusy('buy');
    const r = await buy(plan.id);
    setBusy(null);
    if (!r.ok && r.message) Alert.alert('Daysure Plus is not on yet', r.message);
  };

  const onRestore = async () => {
    if (busy) return;
    setBusy('restore');
    const r = await restore();
    setBusy(null);
    if (r === 'none') Alert.alert('Nothing to restore', `We found no active Daysure Plus subscription on this ${STORE_NAME} account.`);
    if (r === 'failed') Alert.alert('Could not check', 'Check your connection and try again.');
  };

  const onManage = () => manage(plus.manageUrl).catch(() => Alert.alert('Could not open your subscription', `Open ${STORE_NAME} and look under Subscriptions.`));

  const footer = selling ? (
    <View style={{ gap: 10 }}>
      <Button kind="mint" label={plan ? buyLabel(plan) : 'Subscribe'} loading={busy === 'buy'} disabled={!plan || busy !== null} onPress={onBuy} />
      {plan ? (
        <T v="caption" color={C.onDarkMuted} style={{ textAlign: 'center' }}>
          {terms(plan, STORE_NAME)}
        </T>
      ) : null}
      <Pressable accessibilityRole="button" disabled={busy !== null} onPress={onRestore} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
        {busy === 'restore' ? (
          <ActivityIndicator color={C.onDark} />
        ) : (
          <T v="small" color={C.onDark} style={{ fontFamily: F.bodySemi }}>
            Restore purchases
          </T>
        )}
      </Pressable>
    </View>
  ) : plus.status === 'plus' ? (
    <View style={{ gap: 10 }}>
      <Button kind="mint" label="Done" onPress={close} />
      <Button kind="onDark" label="Manage subscription" onPress={onManage} />
    </View>
  ) : (
    <Button kind="mint" label="Got it" onPress={close} />
  );

  return (
    <Screen dark scroll footer={footer}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={8} onPress={close} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -10 }}>
        <Icon name="close" color={C.onDark} />
      </Pressable>

      <View style={{ gap: 8 }}>
        <Pill label="DAYSURE PLUS" bg={C.mint} fg={C.harbor} />
        <T v="h1" color={C.onDark} style={{ fontSize: 30, lineHeight: 34, letterSpacing: -0.8 }}>
          {selling ? 'Plan further than today' : plus.status === 'plus' ? 'You have Daysure Plus' : 'Daysure Plus is free while Daysure is in early access'}
        </T>
        <T v="body" color={C.onDarkMuted}>
          {selling
            ? 'Your daily number, adding spends, receipt sharing and backups are always free.'
            : plus.status === 'plus'
              ? statusLine(plus)
              : 'Everything below is already switched on for you. Nothing to buy, no trial, no card. Your daily number, adding spends, receipt sharing and backups will stay free, whatever happens to Plus.'}
        </T>
      </View>

      {selling ? (
        plus.offers?.length ? (
          <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
            {plus.offers.map((o) => (
              <PlanCard key={o.id} offer={o} on={o.id === plan?.id} onPress={() => setPicked(o.id)} />
            ))}
          </View>
        ) : plus.offersFailed ? (
          <View style={{ gap: 10, backgroundColor: C.harborMid, borderRadius: R.lg, padding: 16 }}>
            <T v="small" color={C.onDark}>
              {`We couldn't load the plans from ${STORE_NAME}. Check your connection and try again.`}
            </T>
            <Button small kind="onDark" label="Try again" onPress={() => void loadOffers()} />
          </View>
        ) : (
          <ActivityIndicator accessibilityLabel="Loading plans" color={C.mint} style={{ paddingVertical: 24 }} />
        )
      ) : null}

      <View style={{ gap: 14, paddingVertical: 4 }}>
        {PERKS.map((p) => (
          <View key={p.t} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.harborMid, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="check" size={14} color={C.mint} strokeWidth={2.6} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="bodySemi" color={C.onDark}>
                {p.t}
              </T>
              <T v="small" color={C.onDarkMuted}>
                {p.s}
              </T>
            </View>
          </View>
        ))}
      </View>
    </Screen>
  );
}

function statusLine(p: PlusState): string {
  if (p.billingIssue) return `${STORE_NAME} couldn't take your last payment. Update your payment method to keep Plus.`;
  if (!p.until) return 'Everything below is switched on.';
  const day = prettyDate(toISODate(new Date(p.until)));
  if (!p.renews) return `Cancelled. Everything below stays on until ${day}.`;
  return p.trial ? `Your free trial runs until ${day}. The first payment is taken then unless you cancel.` : `Renews on ${day}.`;
}

function PlanCard({ offer: o, on, onPress }: { offer: PlanOffer; on: boolean; onPress: () => void }) {
  const trial = trialName(o.trial);
  const yearly = o.kind === 'annual';
  const note = [trial ? `${trial} free trial` : null, yearly && o.perMonth ? `about ${o.perMonth} a month` : null].filter(Boolean).join(' · ');
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={`${yearly ? 'Yearly' : 'Monthly'}, ${o.price} a ${yearly ? 'year' : 'month'}${note ? `, ${note}` : ''}`}
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingVertical: 12, paddingHorizontal: 16, borderRadius: R.lg, borderWidth: 2, borderColor: on ? C.mint : C.harborSoft, backgroundColor: on ? C.harborMid : 'transparent' }}>
      <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: on ? C.mint : C.onDarkMuted, backgroundColor: on ? C.mint : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        {on ? <Icon name="check" size={13} strokeWidth={3} /> : null}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="bodySemi" color={C.onDark}>
          {yearly ? 'Yearly' : 'Monthly'}
        </T>
        {note ? (
          <T v="caption" color={C.onDarkMuted}>
            {note}
          </T>
        ) : null}
      </View>
      <T v="h3" color={C.onDark} style={{ fontFamily: F.display }}>
        {o.price}
        <T v="caption" color={C.onDarkMuted}>{yearly ? ' / year' : ' / month'}</T>
      </T>
    </Pressable>
  );
}
