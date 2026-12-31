/** Check and add several payments read from one screenshot of a payment history. */
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Header, Icon, Pill, Screen, T } from '@/components/ui';
import { showUndo } from '@/components/undo';
import { cycleOf, dayPlan, prettyDate, todayISO } from '@/domain/budget';
import { fmt } from '@/domain/money';
import { alreadyAdded } from '@/features/capture/list';
import { finishSession } from '@/features/capture/pipeline';
import { suggestPlanned } from '@/features/capture/planned';
import { usualCategory } from '@/features/capture/repeats';
import { getSession } from '@/features/capture/session';
import { CategoryPicker, goHome } from '@/features/capture/ui';
import { ListCard } from '@/features/core/components';
import { actions, getState } from '@/store';
import { C, F } from '@/theme/tokens';

export default function ImportList() {
  const { sid } = useLocalSearchParams<{ sid?: string }>();
  const [session] = useState(() => getSession(sid));
  const [open, setOpen] = useState<number | null>(null);
  const [rows, setRows] = useState(() => {
    const { profile, entries } = getState();
    const found = session?.list?.rows ?? [];
    const have = alreadyAdded(found, entries);
    return found.map((r, i) => {
      const foreign = r.currency !== profile.currency;
      const category = usualCategory(entries, r.payee ?? '') ?? r.category ?? 'Other';
      const planned = !r.incoming && !foreign && suggestPlanned(profile, r.amount, r.payee ?? undefined, category);
      return {
        ...r,
        foreign,
        have: have[i],
        category: planned && category === 'Other' ? 'Bills' : category,
        planned,
        // Money coming in starts off: only the user knows if it is pay, a friend paying back or their own transfer.
        on: !r.notDone && !have[i] && !foreign && !r.incoming,
      };
    });
  });

  if (!session || !rows.length) {
    return (
      <Screen footer={<Button label="Back to today" onPress={goHome} />}>
        <Header close title="Payments found" onBack={goHome} />
        <T v="body" color={C.inkMuted}>
          This screenshot has already been handled.
        </T>
      </Screen>
    );
  }

  const cur = getState().profile.currency;
  const byReceived = !!getState().profile.receivedFrom;
  // Spends from before this cycle, or before the day they told us what was left, are in the records but not in today's number.
  const { start } = getState().profile;
  const cycleStart = cycleOf(getState().profile, todayISO()).start;
  const countsFrom = start && start.date > cycleStart ? start.date : cycleStart;
  const picked = rows.filter((r) => r.on);
  const older = picked.some((r) => r.at.slice(0, 10) < countsFrom);
  const spent = picked.filter((r) => !r.incoming).reduce((a, r) => a + r.amount, 0);
  const patch = (i: number, p: Partial<(typeof rows)[number]>) => setRows((rs) => rs.map((r, k) => (k === i ? { ...r, ...p } : r)));

  const save = () => {
    const ids = picked.map(
      (r) =>
        actions.addEntry({
          kind: !r.incoming ? 'expense' : byReceived ? 'income' : 'payback',
          amount: r.amount,
          currency: cur,
          category: r.incoming ? 'Income' : r.category,
          payee: r.payee ?? undefined,
          app: session.list?.app ?? undefined,
          source: session.source,
          at: r.at,
          countsToBudget: !r.planned,
        }).id,
    );
    finishSession(session.id);
    const s = getState();
    const { left } = dayPlan(s.profile, s.entries);
    showUndo(`Added ${ids.length} · ${left < 0 ? `${fmt(-left, cur)} over today` : `${fmt(left, cur)} left today`}`, () => ids.forEach((id) => actions.deleteEntry(id)));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    goHome();
  };

  return (
    <Screen
      scroll
      footer={
        <>
          <Button label={picked.length ? `Add ${picked.length} ${picked.length === 1 ? 'payment' : 'payments'}${spent ? ` · ${fmt(spent, cur)} spent` : ''}` : 'Pick at least one'} disabled={!picked.length} onPress={save} />
          <Button
            kind="ghost"
            label="Add none of these"
            onPress={() => {
              finishSession(session.id);
              goHome();
            }}
          />
        </>
      }>
      <Header close title={`${rows.length} payments found`} onBack={() => (router.canGoBack() ? router.back() : goHome())} />
      <T v="small" color={C.inkMuted} style={{ lineHeight: 20 }}>
        Check the amounts against your screenshot before adding. Tap a payment to change its category.
      </T>
      <ListCard>
        {rows.map((r, i) => {
          const why = r.foreign ? `In ${r.currency}, add it on its own` : r.notDone ? 'Not completed' : r.have ? 'Already added' : null;
          const name = r.payee ?? (r.incoming ? 'Money in' : 'Payment');
          return (
            <View key={i} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: C.lineSoft, paddingVertical: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: r.on, disabled: r.foreign }}
                  accessibilityLabel={`${name}, ${fmt(r.amount, r.currency)}`}
                  disabled={r.foreign}
                  onPress={() => patch(i, { on: !r.on })}
                  style={{ width: 44, height: 48, marginLeft: -8, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ width: 24, height: 24, borderRadius: 7, borderWidth: r.on ? 0 : 2, borderColor: C.field, backgroundColor: r.on ? C.harbor : r.foreign ? C.line : C.white, alignItems: 'center', justifyContent: 'center' }}>
                    {r.on ? <Icon name="check" size={16} color={C.white} /> : null}
                  </View>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityHint={r.incoming ? undefined : 'Change the category'}
                  disabled={r.incoming || r.foreign}
                  onPress={() => setOpen(open === i ? null : i)}
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 }}>
                  <View style={{ flex: 1, gap: 1 }}>
                    <T v="bodySemi" numberOfLines={1} style={{ fontSize: 15 }}>
                      {name}
                    </T>
                    <T v="caption" color={C.inkMuted}>
                      {[r.dated ? prettyDate(r.at.slice(0, 10)) : 'No date shown, using today', r.incoming ? (byReceived ? 'adds to your money' : 'goes back into your budget') : r.planned ? `${r.category}, already in your plan` : r.category].join(' · ')}
                    </T>
                  </View>
                  <T style={{ fontFamily: F.display, fontSize: 16 }} color={r.incoming ? C.ok : C.ink}>{`${r.incoming ? '+' : ''}${fmt(r.amount, r.currency)}`}</T>
                </Pressable>
              </View>
              {why ? <Pill label={why} bg={C.amberSoft} fg={C.amberInk} style={{ alignSelf: 'flex-start', marginLeft: 40, marginBottom: 4 }} /> : null}
              {open === i ? (
                <View style={{ paddingVertical: 8 }}>
                  <CategoryPicker
                    small
                    value={r.category}
                    onChange={(category) => {
                      patch(i, { category, planned: suggestPlanned(getState().profile, r.amount, r.payee ?? undefined, category) });
                      setOpen(null);
                    }}
                  />
                </View>
              ) : null}
            </View>
          );
        })}
      </ListCard>
      {older ? (
        <T v="small" color={C.inkMuted} style={{ lineHeight: 20 }}>
          {`Anything before ${prettyDate(countsFrom)} is saved in your activity but won't change today's number. ${start && start.date === countsFrom ? 'It was already gone when you told Daysure what you had left.' : 'It belongs to your last pay cycle.'}`}
        </T>
      ) : null}
    </Screen>
  );
}
