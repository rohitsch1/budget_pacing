import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { FillBar, GrowBar } from '@/components/motion';
import { Button, Card, Chip, Icon, Screen, T } from '@/components/ui';
import { dayMonth, dayPlan, parseISODate, WEEKDAY_SHORT } from '@/domain/budget';
import { useToday } from '@/features/core/useToday';
import { fmt } from '@/domain/money';
import { cycleLabel, cyclesWithEntries } from '@/features/core/helpers';
import { CatBadge } from '@/features/core/components';
import { buildInsights, type Insight } from '@/features/core/insights';
import { requirePlus, usePlus } from '@/features/plus/state';
import { useStore } from '@/store';
import { C, F, R } from '@/theme/tokens';

export default function Insights() {
  const profile = useStore((s) => s.profile);
  const entries = useStore((s) => s.entries);
  const today = useToday();
  const cycles = useMemo(() => cyclesWithEntries(profile, entries, today), [profile, entries, today]);
  const [pick, setPick] = useState(0);
  const { unlocked } = usePlus();
  const sel = unlocked ? Math.min(pick, cycles.length - 1) : 0;
  const cycle = cycles[sel];
  const refDate = sel === 0 ? today : cycle.end;
  const plan = useMemo(() => dayPlan(profile, entries, refDate), [profile, entries, refDate]);
  const data = useMemo(() => buildInsights(profile, entries, plan, today), [profile, entries, plan, today]);
  const cur = profile.currency;

  return (
    <Screen scroll>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12 }}>
        <T v="h1" style={{ fontSize: 26 }}>
          Insights
        </T>
        {cycles.length === 1 ? (
          <View style={{ paddingVertical: 8, paddingHorizontal: 12, borderRadius: R.pill, backgroundColor: C.white, borderWidth: 1, borderColor: C.chipLine }}>
            <T v="small" style={{ fontFamily: F.bodySemi }}>
              {`This cycle · ${cycleLabel(cycle)}`}
            </T>
          </View>
        ) : null}
      </View>

      {cycles.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginHorizontal: -20 }}>
          <View style={{ width: 12 }} />
          {cycles.map((c, i) => (
            <Chip
              key={c.start}
              label={i === 0 ? 'This cycle' : cycleLabel(c)}
              selected={i === sel}
              icon={i > 0 && !unlocked ? 'lock' : undefined}
              onPress={() => (i === 0 || requirePlus()) && setPick(i)}
            />
          ))}
          <View style={{ width: 12 }} />
        </ScrollView>
      ) : null}

      {!data.hasData ? (
        <Card>
          <T v="bodySemi">Nothing to show yet</T>
          <T v="small" color={C.inkMuted}>
            {"Once you log a few spends, you'll see where your money goes and how each day compares with its limit."}
          </T>
          <Button small label="Add a spend" onPress={() => router.push('/add-expense')} style={{ marginTop: 6 }} />
        </Card>
      ) : (
        <>
          {data.cards[0] ? <InsightCard key={`${cycle.start}-${data.cards[0].id}`} insight={data.cards[0]} dark index={0} /> : null}
          <DailyChart daily={data.daily} cur={cur} />
          <CategoryChart data={data} cur={cur} from={cycle.start} to={cycle.end} />
          {data.weeks.length > 1 ? <WeekChart weeks={data.weeks} cur={cur} /> : null}
          {data.cards.slice(1).map((c, i) => (
            <InsightCard key={`${cycle.start}-${c.id}`} insight={c} dark={false} index={i + 1} />
          ))}
        </>
      )}
    </Screen>
  );
}

function InsightCard({ insight, dark, index }: { insight: Insight; dark: boolean; index: number }) {
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 3) * 60).duration(300)}>
      <Card dark={dark} style={{ gap: 6 }}>
        <T v="label" color={dark ? C.mint : C.link} style={{ letterSpacing: 0.6, fontFamily: F.bodySemi }}>
          {insight.kicker}
        </T>
        <T v="bodySemi" color={dark ? C.onDark : C.ink} style={{ fontSize: 16, lineHeight: 22 }}>
          {insight.title}
        </T>
        {insight.body ? (
          <T v="small" color={dark ? C.onDarkMuted : C.inkMuted} style={{ lineHeight: 19 }}>
            {insight.body}
          </T>
        ) : null}
      </Card>
    </Animated.View>
  );
}

type Cur = Parameters<typeof fmt>[1];

function Legend({ items }: { items: { label: string; color: string; line?: boolean }[] }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {items.map((it) => (
        <View key={it.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <View style={{ width: 10, height: it.line ? 2 : 10, borderRadius: it.line ? 0 : 3, backgroundColor: it.color }} />
          <T v="caption" color={C.inkMuted}>
            {it.label}
          </T>
        </View>
      ))}
    </View>
  );
}

function WeekChart({ weeks, cur }: { weeks: ReturnType<typeof buildInsights>['weeks']; cur: Cur }) {
  const H = 120;
  const max = Math.max(1, ...weeks.map((w) => Math.max(w.spent, w.plan)));
  const label = weeks.map((w) => `${w.label}: ${w.state === 'future' ? `not started, ${fmt(w.plan, cur)} planned` : `${fmt(w.spent, cur)} of ${fmt(w.plan, cur)} planned`}`).join('; ');
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T v="bodySemi">Week by week</T>
        <Legend items={[{ label: 'Spent', color: C.harbor }, { label: 'Over', color: C.coralDeep }, { label: 'Plan', color: C.link, line: true }]} />
      </View>
      <View accessible accessibilityRole="image" accessibilityLabel={`Spending per week against plan. ${label}`} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 18, height: H + 20, paddingHorizontal: 6 }}>
        {weeks.map((w, i) => (
          <View key={w.label} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
            <T v="caption" color={w.state === 'future' ? C.inkMuted : C.ink} style={{ fontFamily: F.bodySemi }}>
              {w.state === 'future' ? '—' : fmt(w.spent, cur)}
            </T>
            <View style={{ width: '100%', height: H, justifyContent: 'flex-end' }}>
              {w.state === 'future' ? (
                <View style={{ width: '100%', height: 2, backgroundColor: C.line }} />
              ) : (
                <GrowBar
                  height={Math.max(4, (Math.max(0, w.spent) / max) * H)}
                  color={w.spent > w.plan && w.plan > 0 ? C.coralDeep : w.state === 'current' ? C.harborSoft : C.harbor}
                  delay={i * 60}
                  radius={5}
                  style={{ maxWidth: 40, alignSelf: 'center' }}
                />
              )}
              {w.plan > 0 ? (
                <View style={{ position: 'absolute', left: -4, right: -4, bottom: (w.plan / max) * H, borderTopWidth: 2, borderStyle: 'dashed', borderColor: C.link }} />
              ) : null}
            </View>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 18, paddingHorizontal: 6 }}>
        {weeks.map((w) => (
          <T key={w.label} v="caption" color={C.inkMuted} style={{ flex: 1, textAlign: 'center' }}>
            {w.label}
          </T>
        ))}
      </View>
    </Card>
  );
}

function DailyChart({ daily, cur }: { daily: ReturnType<typeof buildInsights>['daily']; cur: Cur }) {
  const [picked, setPicked] = useState<string | null>(null);
  if (!daily.length) return null;
  const H = 120;
  const max = Math.max(1, ...daily.map((d) => Math.max(d.spent, d.limit)));
  const sel = daily.find((d) => d.date === picked) ?? daily[daily.length - 1];
  const selDay = parseISODate(sel.date);
  const gap = sel.limit - sel.spent;
  return (
    <Card style={{ gap: 14 }}>
      <View style={{ gap: 8 }}>
        <T v="bodySemi">Daily spend vs limit</T>
        <Legend items={[{ label: 'Within', color: C.success }, { label: 'Over', color: C.coralDeep }, { label: 'Limit', color: C.harbor, line: true }]} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
        <View style={{ gap: 2 }}>
          <T v="caption" color={C.inkMuted}>{`${WEEKDAY_SHORT[selDay.getDay()]}, ${dayMonth(selDay)}`}</T>
          <T v="h2">
            {fmt(sel.spent, cur)}{' '}
            <T v="small" color={C.inkMuted} style={{ fontFamily: F.bodyMed }}>{`of ${fmt(sel.limit, cur)}`}</T>
          </T>
        </View>
        <T v="small" color={gap < 0 ? C.coralInk : C.ok} style={{ fontFamily: F.bodySemi, paddingBottom: 3 }}>
          {gap < 0 ? `${fmt(-gap, cur)} over` : `${fmt(gap, cur)} under`}
        </T>
      </View>
      <View style={{ flexDirection: 'row' }}>
        {daily.map((d, i) => {
          const on = d.date === sel.date;
          const day = parseISODate(d.date);
          return (
            <Pressable
              key={d.date}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${WEEKDAY_SHORT[day.getDay()]} ${dayMonth(day)}: ${fmt(d.spent, cur)} of ${fmt(d.limit, cur)}`}
              onPress={() => setPicked(d.date)}
              style={{ flex: 1, maxWidth: 44, alignItems: 'center', gap: 6, paddingTop: 6, paddingBottom: 4, borderRadius: 10, backgroundColor: on ? C.paper : 'transparent' }}>
              <View style={{ width: '100%', height: H, alignItems: 'center', justifyContent: 'flex-end' }}>
                <GrowBar height={d.spent > 0 ? Math.max(4, (d.spent / max) * H) : 2} color={d.spent > d.limit ? C.coralDeep : d.spent > 0 ? C.success : C.chipLine} delay={i * 25} radius={4} style={{ width: 12 }} />
                <View style={{ position: 'absolute', left: 1, right: 1, bottom: (d.limit / max) * H - 1, height: 2, borderRadius: 1, backgroundColor: C.harbor }} />
              </View>
              <T v="caption" color={on ? C.ink : C.inkMuted} style={{ fontFamily: on ? F.bodyBold : F.body }}>
                {day.getDate()}
              </T>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

function CategoryChart({ data, cur, from, to }: { data: ReturnType<typeof buildInsights>; cur: Cur; from: string; to: string }) {
  const { categories, netTotal, unlinkedRefunds, outsideLimit, outsideCount } = data;
  if (!categories.length && !outsideLimit) return null;
  return (
    <Card style={{ gap: 14 }}>
      {categories.length ? (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <T v="bodySemi">Where it went</T>
            <T v="h3" style={{ fontFamily: F.display }}>
              {fmt(netTotal, cur)}
            </T>
          </View>
          <View style={{ gap: 14 }}>
            {categories.map((c, i) => (
              <Pressable
                key={c.name}
                accessibilityRole="button"
                accessibilityLabel={`${c.name}: ${fmt(c.amount, cur)}, ${Math.round(c.pct * 100)}%. See these spends`}
                hitSlop={{ top: 6, bottom: 6 }}
                onPress={() => router.navigate({ pathname: '/activity', params: { cat: c.name, from, to, at: String(Date.now()) } })}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.6 : 1 })}>
                <CatBadge category={c.name} size={36} />
                <View style={{ flex: 1, gap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                    <T v="small" style={{ flex: 1, fontSize: 14, fontFamily: F.bodySemi }} numberOfLines={1}>
                      {c.name}
                    </T>
                    <T v="caption" color={C.inkMuted}>{`${Math.round(c.pct * 100)}%`}</T>
                    <T v="small" style={{ fontSize: 14, fontFamily: F.bodySemi, fontVariant: ['tabular-nums'] }}>
                      {fmt(c.amount, cur)}
                    </T>
                  </View>
                  <FillBar value={c.pct} color={C.harbor} delay={i * 50} />
                </View>
                <Icon name="chevron" size={16} color={C.inkMuted} />
              </Pressable>
            ))}
          </View>
          <T v="caption" color={C.inkMuted}>
            {`Refunds are taken off the spend they belong to.${unlinkedRefunds > 0 ? ` ${fmt(unlinkedRefunds, cur)} in other refunds is taken off the total.` : ''}`}
          </T>
        </>
      ) : null}
      {outsideLimit > 0 ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, borderTopWidth: categories.length ? 1 : 0, borderTopColor: C.lineSoft, paddingTop: categories.length ? 10 : 0 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <T v="small" style={{ fontFamily: F.bodySemi }}>
              Bills & loans paid
            </T>
            <T v="caption" color={C.inkMuted}>
              {`${outsideCount} ${outsideCount === 1 ? 'payment' : 'payments'} outside your daily limit`}
            </T>
          </View>
          <T v="small" style={{ fontFamily: F.bodyBold }}>
            {fmt(outsideLimit, cur)}
          </T>
        </View>
      ) : null}
    </Card>
  );
}
