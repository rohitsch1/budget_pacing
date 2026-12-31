import { router } from 'expo-router';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Button, Ring, T } from '@/components/ui';
import { WEEKDAY_LONG, dayMonth, dayPlan, isWorkDay, withJoinStart, parseISODate } from '@/domain/budget';
import { fmt } from '@/domain/money';
import { ObScaffold } from '@/features/onboarding/kit';
import { actions, useStore } from '@/store';
import { C, F } from '@/theme/tokens';

const TIPS = [
  ['Tap ', '+', ' after you spend. Amount and category, the rest is optional.'],
  ['Paid with an app? Open the receipt, tap ', 'Share → Daysure', ", and I'll read it for you."],
  ['Your number changes each morning. ', '', "That's the plan working, not a mistake."],
];

export default function Done() {
  const profile = useStore((s) => s.profile);
  const entries = useStore((s) => s.entries);
  const plan = dayPlan(withJoinStart(profile), entries);
  const first = profile.name.trim().split(/\s+/)[0];
  const d = parseISODate(plan.date);
  const toPayday = plan.daysLeft;
  const kind = isWorkDay(profile, plan.date) ? 'a work day' : 'a day off';
  const sub = plan.extraTodayLabel ? `${kind} + ${plan.extraTodayLabel}` : kind;
  const tips = profile.region === 'IN' ? TIPS : TIPS.map((t, i) => (i === 1 ? ['Paid in an app? Open the receipt, tap ', 'Share → Daysure', ", and I'll read it for you."] : t));

  const go = () => {
    actions.completeOnboarding();
    router.replace('/(tabs)');
  };

  return (
    <ObScaffold dark back={false} gap={24} footer={<Button kind="mint" label="Go to Today" onPress={go} />}>
      <View style={{ gap: 8, paddingTop: 12 }}>
        <T v="small" color={C.gold} style={{ fontFamily: F.bodySemi }}>
          {`${WEEKDAY_LONG[d.getDay()]}, ${dayMonth(d)} · ${toPayday === 1 ? 'payday tomorrow' : `${toPayday} days to payday`}`}
        </T>
        <T color={C.onDark} style={{ fontFamily: F.display, fontSize: 30, lineHeight: 35, letterSpacing: -0.6 }}>
          {`You're all set${first ? `, ${first}` : ''}.`}
        </T>
      </View>

      <View style={{ alignItems: 'center' }}>
        <Ring size={250} stroke={18} value={plan.limit > 0 ? 1 : 0} track={C.harborMid}>
          <View style={{ alignItems: 'center', gap: 2, width: 170 }}>
            <T v="label" color={C.onDarkMuted} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ letterSpacing: 0.6, textAlign: 'center' }}>
              TODAY YOU CAN SPEND
            </T>
            <T v="number" color={C.onDark} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
              {fmt(plan.limit, profile.currency)}
            </T>
            <T v="small" color={C.onDarkMuted} numberOfLines={2} style={{ textAlign: 'center' }}>
              {plan.received !== null && plan.limit <= 0 ? 'Add money when it arrives' : sub}
            </T>
          </View>
        </Ring>
      </View>

      <View style={{ gap: 10 }}>
        <T v="bodySemi" color={C.onDarkMuted} style={{ fontSize: 14 }}>
          Three things worth knowing
        </T>
        {tips.map(([a, b, c], i) => (
          <Animated.View key={i} entering={FadeInDown.delay(150 + i * 120).duration(450)} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingHorizontal: 14, paddingVertical: 12, borderRadius: 16, backgroundColor: C.harborMid }}>
            <T color={C.mint} style={{ fontFamily: F.displayBold, fontSize: 14 }}>
              {i + 1}
            </T>
            <T v="small" color={C.onDark} style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>
              {a}
              {b ? (
                <T v="small" color={C.onDark} style={{ fontFamily: F.bodyBold, fontSize: 14 }}>
                  {b}
                </T>
              ) : null}
              {c}
            </T>
          </Animated.View>
        ))}
      </View>
    </ObScaffold>
  );
}
