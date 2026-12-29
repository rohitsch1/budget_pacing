import { Pressable, View } from 'react-native';

import { T } from '@/components/ui';
import { fmt } from '@/domain/money';
import type { Region } from '@/domain/types';
import { AddChip, Bubble, Check, ItemEditor, ListCard, NextButton, ObScaffold, Reply, SkipLink, useObFlow } from '@/features/onboarding/kit';
import { type Item, itemProblem, useItems } from '@/features/onboarding/items';
import { fmtBare, onThe, typical } from '@/features/onboarding/logic';
import { actions, getState, useStore } from '@/store';
import { C, F } from '@/theme/tokens';

const PRESETS: { name: string; note: string; inr: number; us: number }[] = [
  { name: 'Rent', note: 'or mortgage', inr: 10000, us: 1500 },
  { name: 'Electricity', note: 'varies, use a typical month', inr: 1400, us: 140 },
  { name: 'Internet', note: '', inr: 799, us: 65 },
  { name: 'Mobile', note: 'phone plan', inr: 399, us: 60 },
  { name: 'Streaming', note: 'subscriptions', inr: 402, us: 40 },
  { name: 'Insurance', note: 'health, life, vehicle', inr: 1200, us: 180 },
  { name: 'Course or school fees', note: 'monthly share', inr: 2500, us: 200 },
];
const typicalFor = (p: (typeof PRESETS)[number], r: Region) => (r === 'US' ? p.us : typical(p.inr, r));

export default function Bills() {
  const cur = useStore((s) => s.profile.currency);
  const region = useStore((s) => s.profile.region);
  const flow = useObFlow('/onboarding/emi');
  const items = useItems<Item>(
    () => getState().profile.bills,
    true,
    (rows) => actions.updateProfile({ bills: rows.map(({ id, name, amount, dueDay }) => ({ id, name, amount, dueDay })) }),
  );
  const { rows, open, setOpen, total } = items;
  // Ticked presets keep their place in the list; own bills follow.
  const presets = PRESETS.map((p) => ({ p, row: rows.find((r) => r.name === p.name) }));
  const own = rows.filter((r) => !PRESETS.some((p) => p.name === r.name));
  const add = (name: string) => items.add({ name, amount: null, dueDay: null }, 'bill');

  const line = (key: string, name: string, note: string, row: Item | undefined, i: number, preset?: (typeof PRESETS)[number]) => (
    <View key={key} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: C.lineSoft }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 54 }}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: !!row }}
          accessibilityLabel={name || 'New bill'}
          onPress={() => (row ? items.remove(row.id) : add(name))}
          style={{ width: 40, height: 48, justifyContent: 'center' }}>
          <Check on={!!row} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityHint={row ? 'Edit amount and due date' : 'Add this bill'}
          onPress={() => (row ? setOpen(open === row.id ? null : row.id) : add(name))}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
          <View style={{ flex: 1, gap: 1 }}>
            <T v="bodySemi" style={{ fontSize: 14 }}>
              {name || 'New bill'}
            </T>
            <T v="caption" color={C.inkMuted}>
              {row ? (itemProblem(row, true) ?? onThe(row.dueDay ?? 1)) : note || 'Tap if you pay this'}
            </T>
          </View>
          {row?.amount ? <T style={{ fontFamily: F.display, fontSize: 15 }}>{fmt(row.amount, cur)}</T> : null}
        </Pressable>
      </View>
      {row && open === row.id ? (
        <ItemEditor
          item={row}
          currency={cur}
          fixedName={!!preset}
          hint={preset ? `e.g. ${fmtBare(typicalFor(preset, region), cur)}` : undefined}
          onPatch={(p) => items.patch(row.id, p)}
          onRemove={() => items.remove(row.id)}
          onDone={() => setOpen(null)}
        />
      ) : null}
    </View>
  );

  return (
    <ObScaffold
      chapter="MONEY OUT"
      right={flow.isEdit || rows.length ? null : <SkipLink onPress={flow.skip} />}
      footer={<NextButton label={flow.label(rows.length ? 'Continue' : 'I have no regular bills')} missing={items.missing} onPress={flow.go} />}>
      <Bubble>Which bills do you pay every month? Tap one, then add the amount and the day it&apos;s due. Rough is fine.</Bubble>

      <ListCard>
        {presets.map(({ p, row }, i) => line(p.name, p.name, p.note, row, i, p))}
        {own.map((r) => line(r.id, r.name, '', r, 1))}
      </ListCard>
      <View style={{ flexDirection: 'row' }}>
        <AddChip label="Add another bill" onPress={() => add('')} />
      </View>

      <View style={{ flex: 1 }} />
      {total > 0 ? <Reply k="total">{`${fmt(total, cur)} a month. I'll keep this out of your spending money so it never looks spendable.`}</Reply> : null}
    </ObScaffold>
  );
}
