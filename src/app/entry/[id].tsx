import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, Switch, TextInput, View } from 'react-native';

import { DateTimeField, formatWhen } from '@/components/DateTimeField';
import { showUndo } from '@/components/undo';
import { Button, Card, Chip, Header, Screen, T } from '@/components/ui';
import { cleanDecimal, fmt, SYMBOL } from '@/domain/money';
import type { Entry, EntryKind } from '@/domain/types';
import { CategoryPicker } from '@/features/capture/ui';
import { useLeaveGuard } from '@/features/core/useLeaveGuard';
import { loanWords } from '@/domain/words';
import { CatBadge, Row } from '@/features/core/components';
import { actions, useStore } from '@/store';
import { C, F, R } from '@/theme/tokens';

const KIND_TITLE: Record<Entry['kind'], string> = { expense: 'Expense', refund: 'Refund', payback: 'Paid back', income: 'Money in' };
const KINDS: { k: EntryKind; l: string }[] = [
  { k: 'expense', l: 'Expense' },
  { k: 'refund', l: 'Refund' },
  { k: 'payback', l: 'Paid back' },
  { k: 'income', l: 'Income' },
];
const SOURCE: Record<Entry['source'], string> = { manual: 'Added by hand', share: 'Shared from another app', screenshot: 'Read from a screenshot' };

export default function EntryDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const entry = useStore((s) => s.entries.find((e) => e.id === id));
  if (!entry) {
    return (
      <Screen>
        <Header title="Entry" />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <T v="bodySemi">This entry no longer exists</T>
          <Button small kind="secondary" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        </View>
      </Screen>
    );
  }
  return <Editor key={entry.id} entry={entry} />;
}

function Editor({ entry }: { entry: Entry }) {
  const [amount, setAmount] = useState(Number.isInteger(entry.amount) ? String(entry.amount) : entry.amount.toFixed(2));
  const [category, setCategory] = useState(entry.category);
  const [payee, setPayee] = useState(entry.payee ?? '');
  const [note, setNote] = useState(entry.note ?? '');
  const [at, setAt] = useState(entry.at);
  const [kind, setKind] = useState<EntryKind>(entry.kind);
  const [method, setMethod] = useState(entry.method ?? '');
  const [counts, setCounts] = useState(entry.countsToBudget);
  const refunded = useStore((s) => (entry.refundOf ? s.entries.find((e) => e.id === entry.refundOf) : undefined));

  const entries = useStore((s) => s.entries);
  const refunds = entries.filter((e) => e.kind === 'refund' && e.refundOf === entry.id);
  const region = useStore((s) => s.profile.region);
  const parsed = Number(amount);
  const valid = Number.isFinite(parsed) && parsed > 0;
  const dirty =
    parsed !== entry.amount ||
    category !== entry.category ||
    payee.trim() !== (entry.payee ?? '') ||
    note.trim() !== (entry.note ?? '') ||
    at !== entry.at ||
    kind !== entry.kind ||
    method.trim() !== (entry.method ?? '') ||
    counts !== entry.countsToBudget;

  const changeKind = (k: EntryKind) => {
    setKind(k);
    // money in shows as Income unless it's a refund of a category; going back to expense needs a real category
    if (k === 'income' || k === 'payback') setCategory('Income');
    else if (category === 'Income') setCategory('Other');
  };

  const apply = () => {
    actions.updateEntry(entry.id, {
      amount: Math.round(parsed * 100) / 100,
      category,
      payee: payee.trim() || undefined,
      note: note.trim() || undefined,
      at,
      kind,
      method: method.trim() || undefined,
      // a typed-in method no longer matches the old tag
      methodTag: method.trim() === (entry.method ?? '') ? entry.methodTag : undefined,
      countsToBudget: counts,
      refundOf: kind === 'refund' ? entry.refundOf : undefined,
    });
  };
  const release = useLeaveGuard(() => dirty && valid, apply);
  const save = () => {
    release();
    apply();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  // No warning first: the bar on the next screen offers Undo.
  const remove = () => {
    release();
    const gone = [entry, ...refunds];
    actions.deleteEntry(entry.id);
    const what = `${fmt(entry.amount, entry.currency)} ${entry.payee || entry.category}`;
    showUndo(refunds.length ? `Deleted ${what} and its refund` : `Deleted ${what}`, () => actions.putBack(gone));
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const input = {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.field,
    backgroundColor: C.white,
    paddingHorizontal: 14,
    fontFamily: F.body,
    fontSize: 15,
    color: C.ink,
  } as const;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen
        scroll
        footer={
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button kind="secondary" label="Delete" onPress={remove} style={{ flex: 1 }} />
            <Button label={valid ? 'Save' : 'Enter an amount'} onPress={save} disabled={!dirty || !valid} style={{ flex: 2 }} />
          </View>
        }>
        <Header title={KIND_TITLE[kind]} />
        <View style={{ alignItems: 'center', gap: 10, paddingVertical: 8 }}>
          <CatBadge category={category} size={48} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <T v="number" color={C.inkMuted} style={{ fontSize: 36 }}>
              {SYMBOL[entry.currency].trim()}
            </T>
            <TextInput
              accessibilityLabel="Amount"
              value={amount}
              onChangeText={(t) => setAmount(cleanDecimal(t))}
              keyboardType="decimal-pad"
              selectTextOnFocus
              style={{ fontFamily: F.display, fontSize: 46, color: C.ink, width: Math.min(270, Math.max(80, amount.length * 27 + 8)), paddingVertical: 0 }}
            />
          </View>
          {kind === 'refund' && entry.refundOf ? (
            <T v="small" color={C.inkMuted}>
              {refunded
                ? `Refund of ${fmt(refunded.amount, refunded.currency)} · ${refunded.payee || refunded.note || refunded.category}, ${formatWhen(refunded.at)}`
                : 'Refund of a purchase that was deleted'}
            </T>
          ) : null}
        </View>

        <T v="label" color={C.inkMuted}>
          WHEN
        </T>
        <DateTimeField value={at} onChange={setAt} />

        <T v="label" color={C.inkMuted}>
          TYPE
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {KINDS.map((x) => (
            <Chip key={x.k} label={x.l} selected={x.k === kind} onPress={() => changeKind(x.k)} />
          ))}
        </View>

        <T v="label" color={C.inkMuted}>
          CATEGORY
        </T>
        <CategoryPicker value={category} onChange={setCategory} extra={kind === 'expense' ? [] : ['Income']} />
        {refunded && kind === 'refund' ? (
          <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/entry/[id]', params: { id: refunded.id } })}>
            <T v="small" color={C.link} style={{ fontFamily: F.bodySemi }}>
              Open the purchase this refunds
            </T>
          </Pressable>
        ) : null}

        <T v="label" color={C.inkMuted}>
          {kind === 'expense' ? 'PAID TO' : 'FROM'}
        </T>
        <TextInput value={payee} onChangeText={setPayee} placeholder="Merchant or person" placeholderTextColor={C.inkFaint} style={input} />

        <T v="label" color={C.inkMuted}>
          NOTE
        </T>
        <TextInput value={note} onChangeText={setNote} placeholder="Add a note" placeholderTextColor={C.inkFaint} style={input} />

        <T v="label" color={C.inkMuted}>
          {kind === 'expense' ? 'PAID WITH' : 'METHOD'}
        </T>
        <TextInput
          value={method}
          onChangeText={setMethod}
          placeholder={region === 'IN' ? 'UPI, Card, Cash…' : 'Card, Cash, Venmo…'}
          placeholderTextColor={C.inkFaint}
          accessibilityLabel="Payment method"
          style={input}
        />

        <Card style={{ paddingVertical: 4, gap: 0, borderRadius: R.lg }}>
          <Row
            label="Counts toward daily limit"
            sub={counts ? undefined : kind === 'expense' ? `Already in your plan (${loanWords(region).planned})` : 'Kept out of your daily limit'}
            right={
              <Switch
                accessibilityLabel="Counts toward daily limit"
                value={counts}
                onValueChange={setCounts}
                trackColor={{ true: C.harbor, false: C.chipLine }}
                thumbColor={C.white}
              />
            }
          />
          {entry.methodTag && method.trim() === (entry.method ?? '') ? <Row label="Account type" value={entry.methodTag} /> : null}
          {entry.app ? <Row label="App" value={entry.app} /> : null}
          {entry.ref ? <Row label="Reference" value={entry.ref} /> : null}
          <Row label="Source" value={SOURCE[entry.source]} last />
        </Card>
      </Screen>
    </KeyboardAvoidingView>
  );
}
