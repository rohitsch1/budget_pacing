import { Pressable, View } from 'react-native';

import { T } from '@/components/ui';
import { fmt } from '@/domain/money';
import { AddChip, Bubble, ItemEditor, ListCard, NextButton, ObScaffold, Reply, SkipLink, useObFlow } from '@/features/onboarding/kit';
import { type Item, itemProblem, useItems } from '@/features/onboarding/items';
import { fmtBare, sumAmounts, typical } from '@/features/onboarding/logic';
import { actions, getState, useStore } from '@/store';
import { C, F } from '@/theme/tokens';

const SUGGEST: { name: string; note: string; inr: number; us: number }[] = [
  { name: 'Groceries', note: 'Monthly stock-up + top-ups', inr: 6000, us: 400 },
  { name: 'Fuel', note: 'Car, bike', inr: 2000, us: 150 },
  { name: 'Gym membership', note: 'Fitness, sports club', inr: 2000, us: 40 },
  { name: 'House help', note: 'Cleaning, cooking', inr: 2500, us: 150 },
  { name: 'Sending home', note: 'Family support', inr: 1500, us: 200 },
  { name: 'Medicines', note: 'Regular prescriptions', inr: 800, us: 30 },
  { name: 'Pet care', note: 'Food, vet', inr: 1500, us: 80 },
  { name: "Kids' classes", note: 'Tuition, hobbies', inr: 2000, us: 120 },
];

export default function Routine() {
  const profile = useStore((s) => s.profile);
  const flow = useObFlow('/onboarding/week');
  const cur = profile.currency;
  const items = useItems<Item>(
    () => getState().profile.routineItems.map((x) => ({ ...x, dueDay: null })),
    false,
    (rows) => {
      const next = rows.map(({ id, name, amount }) => ({ id, name, amount }));
      actions.updateProfile({ routineItems: next, routineMonthly: sumAmounts(next) });
    },
  );
  const { rows, open, setOpen, total } = items;
  const hint = (name: string) => {
    const s = SUGGEST.find((x) => x.name === name);
    return s ? `e.g. ${fmtBare(profile.region === 'US' ? s.us : typical(s.inr, profile.region), cur)}` : undefined;
  };

  return (
    <ObScaffold
      chapter="MONEY OUT"
      right={flow.isEdit || rows.length ? null : <SkipLink onPress={flow.skip} />}
      footer={<NextButton label={flow.label(total > 0 ? `Continue · ${fmt(total, cur)} a month` : rows.length ? 'Continue' : 'Nothing regular')} missing={items.missing} onPress={flow.go} />}>
      <Bubble>Some spending isn&apos;t a bill, but happens every month anyway: the big grocery run, fuel, the gym. Tap what applies and add a rough amount, so it doesn&apos;t eat into your daily number.</Bubble>

      {rows.length ? (
        <ListCard>
          {rows.map((it, i) => (
            <View key={it.id} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: C.lineSoft }}>
              {open === it.id ? (
                <>
                  {it.name && SUGGEST.some((s) => s.name === it.name) ? (
                    <T v="bodySemi" style={{ fontSize: 14, paddingTop: 12 }}>
                      {it.name}
                    </T>
                  ) : null}
                  <ItemEditor
                    item={it}
                    currency={cur}
                    needDue={false}
                    fixedName={SUGGEST.some((s) => s.name === it.name)}
                    hint={hint(it.name)}
                    onPatch={(p) => items.patch(it.id, p)}
                    onRemove={() => items.remove(it.id)}
                    onDone={() => setOpen(null)}
                  />
                </>
              ) : (
                <Pressable accessibilityRole="button" accessibilityHint="Edit" onPress={() => setOpen(it.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingVertical: 8 }}>
                  <View style={{ flex: 1, gap: 1 }}>
                    <T v="bodySemi" style={{ fontSize: 14 }}>
                      {it.name || 'Something regular'}
                    </T>
                    <T v="caption" color={C.inkMuted}>
                      {itemProblem(it, false) ?? SUGGEST.find((s) => s.name === it.name)?.note ?? 'Every month'}
                    </T>
                  </View>
                  <T style={{ fontFamily: F.display, fontSize: 15 }}>{it.amount ? fmt(it.amount, cur) : '—'}</T>
                </Pressable>
              )}
            </View>
          ))}
        </ListCard>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {SUGGEST.filter((s) => !rows.some((i) => i.name === s.name)).map((s) => (
          <AddChip key={s.name} label={s.name} onPress={() => items.add({ name: s.name, amount: null, dueDay: null }, 'rt')} />
        ))}
        <AddChip label="Something else" onPress={() => items.add({ name: '', amount: null, dueDay: null }, 'rt')} />
      </View>

      <View style={{ flex: 1 }} />
      {total > 0 && !items.missing ? <Reply k="total">{`${fmt(total, cur)} a month, set aside. Your daily number only covers the day-to-day.`}</Reply> : null}
    </ObScaffold>
  );
}
