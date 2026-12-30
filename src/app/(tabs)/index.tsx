import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Button, Card, Icon, Pill, Screen, T } from '@/components/ui';
import { CountUp, DayArc, FillBar } from '@/components/motion';
import { dayMonth, dayPlan, isWorkDay, nextPayday, parseISODate, prettyDate, WEEKDAY_LONG, WEEKDAY_SHORT } from '@/domain/budget';
import { useToday } from '@/features/core/useToday';
import { fmt } from '@/domain/money';
import { DateTile, EntryRow, LinkText, ListCard, PendingBanner } from '@/features/core/components';
import { billsInCycle, cycleSummary, editRoute, entriesOn, greeting, lowMoney, overPlan, planTotalsEmpty } from '@/features/core/helpers';
import { actions, useStore } from '@/store';
import { C, F, R, SHADOW } from '@/theme/tokens';

const STATUS = {
  ok: { label: 'On track', bg: C.okSoft, fg: C.ok },
  tight: { label: 'Getting tight', bg: C.amberSoft, fg: C.amber },
  over: { label: 'Over today', bg: C.coralSoft, fg: C.coralInk },
} as const;

/** Room for cents and long amounts inside the arc. */
function bigSize(text: string) {
  const fontSize = text.length <= 5 ? 56 : text.length <= 7 ? 46 : text.length <= 9 ? 38 : 30;
  return { fontSize, lineHeight: fontSize + 6 };
}

export default function Today() {
  const profile = useStore((s) => s.profile);
  const entries = useStore((s) => s.entries);
  const seenShareHowTo = useStore((s) => s.seenShareHowTo);

  const today = useToday();
  const plan = useMemo(() => dayPlan(profile, entries, today), [profile, entries, today]);
  const cycle = cycleSummary(plan);
  const bills = useMemo(() => billsInCycle(profile, plan), [profile, plan]);
  const todays = useMemo(() => entriesOn(entries, plan.date), [entries, plan.date]);
  const newPlan = overPlan(profile, entries, plan);
  const warn = lowMoney(profile, entries, plan);
  const cur = profile.currency;
  // "That's fine" is only true while the days left can still absorb it
  const showNewPlan = plan.status === 'over' && !!newPlan && cycle.left >= 0 && warn?.reason !== 'plan' && profile.overAckDate !== plan.date;

  const now = new Date();
  const d = parseISODate(plan.date);
  const work = isWorkDay(profile, plan.date);
  const over = plan.status === 'over';
  const dateLine = `${WEEKDAY_LONG[d.getDay()]}, ${dayMonth(d)} · ${work ? 'work day' : 'day off'}`;
  const name = profile.name.trim();
  const usedPct = plan.limit > 0 ? Math.round((plan.spentToday / plan.limit) * 100) : plan.spentToday > 0 ? 100 : 0;
  const st = STATUS[plan.status];
  const noPlan = planTotalsEmpty(profile);
  const nextBill = bills.upcoming[0];
  const paydayDate = nextPayday(profile, plan.date);

  return (
    <Screen scroll>
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T v="small" color={C.inkMuted}>
            {dateLine}
          </T>
          <T v="h2">{name ? `${greeting(now)}, ${name}` : greeting(now)}</T>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Profile and settings"
          onPress={() => router.push('/settings')}
          style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' }}>
          <T v="h3" style={{ fontFamily: F.displayBold, fontSize: 15 }}>
            {(name[0] ?? 'P').toUpperCase()}
          </T>
        </Pressable>
      </View>

      {/* Hero: today's limit */}
      <Animated.View entering={FadeInDown.duration(300)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${over ? 'Over today by' : 'Left today'} ${fmt(Math.abs(plan.left), cur)}. Today's limit ${fmt(plan.limit, cur)}. See how it works`}
          onPress={() => router.push('/daily-detail')}
          style={({ pressed }) => ({ backgroundColor: C.harbor, borderRadius: R.xl, padding: 20, gap: 14, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
          <DayArc value={usedPct / 100} over={over}>
            <T v="label" color={C.onDarkMuted} style={{ letterSpacing: 0.8, fontFamily: F.bodySemi }}>
              {over ? 'OVER TODAY BY' : 'LEFT TODAY'}
            </T>
            <CountUp
              value={Math.abs(plan.left)}
              format={(n) => fmt(n, cur)}
              v="display"
              color={over ? C.coral : C.onDark}
              style={{ textAlign: 'center', ...bigSize(fmt(Math.abs(plan.left), cur)) }}
              adjustsFontSizeToFit
              numberOfLines={1}
            />
          </DayArc>
          <Pill label={st.label} bg={st.bg} fg={st.fg} style={{ alignSelf: 'center' }} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <HeroStat label="Today's limit" value={fmt(plan.limit, cur)} />
            <HeroStat label={over ? 'Spent' : 'Spent so far'} value={fmt(plan.spentToday, cur)} />
          </View>
        </Pressable>
      </Animated.View>

      <PendingBanner />

      {noPlan ? (
        <Card>
          <T v="bodySemi">Your plan is empty</T>
          <T v="small" color={C.inkMuted}>
            Add your income and bills so Daysure can work out what you can spend each day.
          </T>
          <LinkText label="Add income" onPress={() => router.push(editRoute('income'))} />
        </Card>
      ) : null}

      {/* Early warning: money could run short. One message at a time: the new plan after an overspend comes first. */}
      {warn && !showNewPlan ? (
        <Card style={{ backgroundColor: C.amberSoft, borderColor: C.amberSoft, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="info" size={18} color={C.amber} />
            <T v="bodySemi" color={C.amberInk} style={{ flex: 1 }}>
              {warn.title}
            </T>
          </View>
          <T v="small" color={C.amberInk} style={{ lineHeight: 20 }}>
            {`${warn.reason === 'plan' ? 'Trimming a bill, saving or goal would give you more room. ' : ''}${
              warn.perDay > 0
                ? `About ${fmt(warn.perDay, cur)} a day is left until payday`
                : 'Nothing is left for day-to-day spending until payday'
            } (${warn.daysLeft} ${warn.daysLeft === 1 ? 'day' : 'days'}).${warn.reason === 'plan' ? '' : cycle.left < 0 ? ` You're ${fmt(-cycle.left, cur)} past this cycle's spending money, so unless more comes in it has to come from savings or bills.` : ' Your bills and savings are still set aside.'}`}
          </T>
          <LinkText label="Review your plan" onPress={() => router.push('/plan')} />
        </Card>
      ) : null}

      {/* Over: the new plan */}
      {showNewPlan && newPlan ? (
        <Card style={{ gap: 12 }}>
          <T v="bodySemi" style={{ fontSize: 16 }}>
            {"That's fine, here's the new plan"}
          </T>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <NewLimit label={`Tomorrow (${WEEKDAY_SHORT[parseISODate(newPlan.tomorrow).getDay()]})`} now={newPlan.tomorrowNow} was={newPlan.tomorrowWas} cur={cur} />
            {newPlan.other ? (
              <NewLimit label={newPlan.otherIsWork ? 'Next work day' : 'Next day off'} now={newPlan.otherNow} was={newPlan.otherWas} cur={cur} />
            ) : null}
          </View>
          <T v="small" color={C.inkMuted} style={{ fontSize: 14, lineHeight: 21 }}>
            {`The extra ${fmt(newPlan.over, cur)} is spread over the ${newPlan.daysLeft} ${newPlan.daysLeft === 1 ? 'day' : 'days'} left${
              newPlan.lessPerWorkDay > 0 ? `, about ${fmt(newPlan.lessPerWorkDay, cur)} less on a work day` : ''
            }. Your bills and savings are untouched.`}
          </T>
          <Button small label="Got it" onPress={() => actions.updateProfile({ overAckDate: plan.date })} />
        </Card>
      ) : null}

      {/* This cycle + payday */}
      {over ? (
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T v="caption" color={C.inkMuted} style={{ fontFamily: F.bodySemi }}>
              This cycle
            </T>
            {cycle.left >= 0 ? <Pill label="Still on track" bg={C.okSoft} fg={C.ok} /> : <Pill label="Over for the cycle" bg={C.coralSoft} fg={C.coralInk} />}
          </View>
          <T v="h2">
            {fmt(Math.abs(cycle.left), cur)}{' '}
            <T v="small" color={C.inkMuted} style={{ fontFamily: F.bodyMed }}>
              {cycle.left < 0
                ? `more than ${plan.flexibleTotal > 0 ? `the ${fmt(plan.flexibleTotal, cur)} it had` : 'it had'}`
                : `left${cycle.left > plan.flexibleTotal ? '' : ` of ${fmt(plan.flexibleTotal, cur)}`}`}
            </T>
          </T>
          <FillBar value={cycle.fraction} color={C.ink} />
          <T v="caption" color={C.inkMuted}>
            {`${plan.daysLeft - 1} ${plan.daysLeft === 2 ? 'day' : 'days'} after today`}
          </T>
        </Card>
      ) : (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Card style={{ flex: 3, padding: 16 }}>
            <T v="caption" color={C.inkMuted} style={{ fontFamily: F.bodySemi }}>
              This cycle
            </T>
            <T v="h2" adjustsFontSizeToFit numberOfLines={1}>
              {fmt(cycle.left, cur)}
            </T>
            <T v="caption" color={C.inkMuted}>
              {cycle.left > plan.flexibleTotal ? 'left to spend' : `left of ${fmt(plan.flexibleTotal, cur)}`}
            </T>
            <FillBar value={cycle.fraction} color={C.ink} />
            <T v="caption" color={C.inkMuted}>
              {`Day ${cycle.dayIndex} of ${plan.cycle.days} · ${Math.max(0, Math.round(cycle.fraction * 100))}% spent`}
            </T>
          </Card>
          <Card style={{ flex: 2, padding: 16 }}>
            <T v="caption" color={C.inkMuted} style={{ fontFamily: F.bodySemi }}>
              Payday in
            </T>
            <T v="h2">{`${plan.daysLeft} ${plan.daysLeft === 1 ? 'day' : 'days'}`}</T>
            <T v="caption" color={C.inkMuted}>
              {prettyDate(paydayDate)}
            </T>
          </Card>
        </View>
      )}

      {/* Today's spends */}
      <View style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T v="h3" style={{ fontFamily: F.display }}>
              Today
            </T>
            <LinkText label="See all" onPress={() => router.push('/activity')} />
          </View>
          {todays.length ? (
            <ListCard>
              {todays.slice(0, 6).map((e, i, a) => (
                <EntryRow key={e.id} entry={e} last={i === a.length - 1} />
              ))}
            </ListCard>
          ) : (
            <Card style={{ gap: 12 }}>
              <T v="small" color={C.inkMuted}>
                Nothing logged today yet. Add each spend and the number above stays right.
              </T>
              <Button small kind="secondary" label="Add a spend" onPress={() => router.push('/add-expense')} />
            </Card>
          )}
      </View>

      {/* Next bill */}
      {nextBill ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/plan')}
          style={({ pressed }) => ({
            backgroundColor: C.white,
            borderWidth: 1,
            borderColor: C.lineSoft,
            boxShadow: SHADOW,
            borderRadius: R.lg,
            padding: 16,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            opacity: pressed ? 0.7 : 1,
          })}>
          <DateTile date={nextBill.date} />
          <View style={{ flex: 1, gap: 2 }}>
            <T v="bodySemi">{`${nextBill.name} · ${fmt(nextBill.amount, cur)}`}</T>
            <T v="caption" color={C.inkMuted}>
              {bills.upcoming.length > 1
                ? `Already set aside · ${bills.upcoming.length - 1} more ${bills.upcoming.length === 2 ? 'bill' : 'bills'} this cycle`
                : 'Already set aside · last bill this cycle'}
            </T>
          </View>
          <Icon name="chevron" size={18} />
        </Pressable>
      ) : null}

      {/* One-time share how-to */}
      {!seenShareHowTo ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: C.mintSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="share" size={20} />
          </View>
          <Pressable
            accessibilityRole="button"
            style={{ flex: 1, gap: 2 }}
            onPress={() => {
              actions.markShareHowToSeen();
              router.push('/share/how-to');
            }}>
            <T v="bodySemi">Add payments from any app</T>
            <T v="caption" color={C.inkMuted}>
              Share the payment screen to Daysure. Two taps, no typing.
            </T>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" hitSlop={10} onPress={() => actions.markShareHowToSeen()}>
            <Icon name="close" size={18} color={C.inkFaint} />
          </Pressable>
        </Card>
      ) : null}
    </Screen>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.harborMid, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12, gap: 2 }}>
      <T v="caption" color={C.onDarkMuted}>
        {label}
      </T>
      <T v="h3" color={C.onDark} style={{ fontFamily: F.display, fontSize: 18 }}>
        {value}
      </T>
    </View>
  );
}

function NewLimit({ label, now, was, cur }: { label: string; now: number; was: number; cur: Parameters<typeof fmt>[1] }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <T v="caption" color={C.inkMuted}>
        {label}
      </T>
      <T v="h2">
        {fmt(now, cur)}{' '}
        {was !== now ? (
          <T v="small" color={C.inkMuted} style={{ fontFamily: F.bodyMed, fontSize: 14, textDecorationLine: 'line-through' }}>
            {fmt(was, cur)}
          </T>
        ) : null}
      </T>
    </View>
  );
}
