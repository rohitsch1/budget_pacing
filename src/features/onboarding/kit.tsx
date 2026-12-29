/**
 * Onboarding building blocks: the chat-style scaffold, Daysure / reply bubbles with pop-in motion,
 * amount + due-day inputs, toggles and the edit-mode aware navigation hook.
 */
import { type Href, router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { type ComponentRef, type ReactNode, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Icon, PaceBubble, T } from '@/components/ui';
import { cleanDecimal, SYMBOL } from '@/domain/money';
import type { CurrencyCode, Weekday } from '@/domain/types';
import { C, F, R, S } from '@/theme/tokens';

import { useLeaveGuard } from '@/features/core/useLeaveGuard';
import { actions, getState } from '@/store';

import { getDraft, updateDraft } from './draft';
import { type Item, itemProblem } from './items';
import { fmtBare, onThe } from './logic';

// ---------- navigation ----------
/** `edit=1` → primary button says Save and goes back; otherwise pushes the next step. */
export function useObFlow(next: Href) {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const isEdit = edit === '1';
  // Edits apply as you type so the totals on screen stay live; leaving without Save can put the old plan back.
  const [before] = useState(() => ({ profile: getState().profile, draft: getDraft() }));
  const release = useLeaveGuard(
    () => isEdit && JSON.stringify(getState().profile) !== JSON.stringify(before.profile),
    () => {},
    () => {
      actions.updateProfile(before.profile);
      updateDraft(before.draft);
    },
  );
  return {
    isEdit,
    label: (l: string) => (isEdit ? 'Save' : l),
    go: () => {
      release();
      if (isEdit) router.back();
      else router.push(next);
    },
    skip: () => router.push(next),
  };
}

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/onboarding/welcome');
}

// ---------- scaffold ----------
export function ObScaffold({
  chapter,
  dark = false,
  back = true,
  right,
  footer,
  children,
  gap = 14,
  reveal,
}: {
  chapter?: string;
  dark?: boolean;
  back?: boolean;
  right?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  gap?: number;
  /** changes when a new question appears: scrolls it into view */
  reveal?: string | number;
}) {
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const shown = useRef(reveal);
  useEffect(() => {
    if (shown.current === reveal) return;
    shown.current = reveal;
    const t = setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 250);
    return () => clearTimeout(t);
  }, [reveal]);
  const insets = useSafeAreaInsets();
  const bg = dark ? C.harbor : C.paper;
  const ink = dark ? C.onDark : C.ink;
  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        {back || chapter || right ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              minHeight: 44,
              paddingTop: insets.top + 4,
              paddingHorizontal: S.gutter,
            }}>
            {back ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back"
                hitSlop={8}
                onPress={goBack}
                style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -10 }}>
                <Icon name="back" color={ink} />
              </Pressable>
            ) : null}
            <T v="label" color={dark ? C.onDarkMuted : C.link} style={{ flex: 1 }}>
              {chapter ?? ''}
            </T>
            {right}
          </View>
        ) : (
          <View style={{ height: insets.top + 12 }} />
        )}
        <ScrollView
          ref={scroller}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: S.gutter, paddingTop: 8, paddingBottom: 24, gap, flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
        {footer ? (
          <View style={{ paddingHorizontal: S.gutter, paddingTop: 8, paddingBottom: insets.bottom + 16, gap: 8, backgroundColor: bg }}>
            {footer}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </View>
  );
}

export function SkipLink({ onPress, label = 'Skip for now', dark = false }: { onPress: () => void; label?: string; dark?: boolean }) {
  return (
    <Pressable accessibilityRole="button" hitSlop={10} onPress={onPress} style={{ paddingHorizontal: 4, paddingVertical: 10 }}>
      <T v="bodySemi" color={dark ? C.mint : C.link} style={{ fontSize: 14 }}>
        {label}
      </T>
    </Pressable>
  );
}

/** Primary button that stays off until everything needed is answered, and says what is missing. */
export function NextButton({ label, onPress, missing }: { label: string; onPress: () => void; missing?: string | null }) {
  return (
    <View style={{ gap: 8 }}>
      {missing ? (
        <T v="small" color={C.inkMuted} accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>
          {missing}
        </T>
      ) : null}
      <Button label={label} disabled={!!missing} onPress={onPress} />
    </View>
  );
}

// ---------- chat ----------
export function Bubble({ children, delay = 150 }: { children: ReactNode; delay?: number }) {
  return (
    <Animated.View entering={FadeInDown.delay(delay).duration(450)}>
      <PaceBubble>{children}</PaceBubble>
    </Animated.View>
  );
}

/** Daysure's reply to the user's answer (right aligned, harbor). Re-animates when `k` changes. */
export function Reply({ children, k, delay = 250 }: { children: ReactNode; k?: string; delay?: number }) {
  return (
    <Animated.View key={k} entering={FadeIn.delay(delay).duration(350)} style={{ alignSelf: 'flex-end', maxWidth: '88%' }}>
      <View style={{ backgroundColor: C.harbor, borderRadius: 18, borderTopRightRadius: 4, paddingHorizontal: 14, paddingVertical: 12 }}>
        {typeof children === 'string' ? (
          <T v="small" color={C.onDark} style={{ fontSize: 14, lineHeight: 21 }}>
            {children}
          </T>
        ) : (
          children
        )}
      </View>
    </Animated.View>
  );
}

export function Question({ children }: { children: ReactNode }) {
  return (
    <T v="h2" style={{ fontSize: 20, lineHeight: 25 }}>
      {children}
    </T>
  );
}

// ---------- inputs ----------
function parseAmount(s: string): number | null {
  const t = cleanDecimal(s);
  return t ? Number(t) : null;
}

/** Group the whole part while keeping exactly the decimals typed so far ("1,234." / "4.7"). */
function showTyped(s: string, currency: CurrencyCode): string {
  const t = cleanDecimal(s);
  if (!t) return '';
  const [whole, dec] = t.split('.');
  const w = fmtBare(Number(whole), currency);
  return dec === undefined ? w : `${w}.${dec}`;
}

export function AmountInput({
  value,
  onChange,
  currency,
  size = 'md',
  label,
  placeholder = '0',
  autoFocus,
  onDone,
  style,
}: {
  value: number | null | undefined;
  onChange: (v: number | null) => void;
  currency: CurrencyCode;
  size?: 'sm' | 'md' | 'lg';
  label: string;
  placeholder?: string;
  autoFocus?: boolean;
  /** the user finished typing (left the field or pressed done) */
  onDone?: () => void;
  style?: ViewStyle;
}) {
  const [focused, setFocused] = useState(false);
  const [typed, setTyped] = useState('');
  const cents = currency !== 'INR'; // rupee amounts are shown and planned in whole rupees
  const saved = value ? fmtBare(value, currency) : '';
  // Show exactly what was typed ("4.", "4.70") while it still matches the stored amount.
  const text = typed && (parseAmount(typed) || null) === (value || null) ? typed : saved;
  const type = (t: string) => {
    // some keyboards only offer a comma as the decimal key
    let next = cents && t === `${text},` ? `${text}.` : t;
    if (!cents) next = next.split('.')[0];
    const shown = showTyped(next, currency);
    setTyped(shown);
    onChange(parseAmount(shown));
  };
  const fs = size === 'lg' ? 32 : size === 'md' ? 18 : 15;
  const h = size === 'lg' ? 52 : size === 'md' ? 50 : 40;
  const boxed = size !== 'lg';
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          height: h,
          minWidth: 0,
        },
        boxed && {
          paddingHorizontal: 12,
          borderRadius: 14,
          backgroundColor: C.white,
          borderWidth: focused ? 1.5 : 1,
          borderColor: focused ? C.harbor : C.field,
        },
        style,
      ]}>
      <T style={{ fontFamily: F.display, fontSize: size === 'lg' ? 22 : fs, color: C.inkMuted }}>{SYMBOL[currency].trim()}</T>
      <TextInput
        accessibilityLabel={label}
        value={text}
        onChangeText={type}
        keyboardType={cents ? 'decimal-pad' : 'number-pad'}
        returnKeyType="done"
        placeholder={placeholder}
        placeholderTextColor={C.inkFaint}
        autoFocus={autoFocus}
        onFocus={() => {
          setFocused(true);
        }}
        onBlur={() => {
          setFocused(false);
          setTyped('');
          onDone?.();
        }}
        selectTextOnFocus
        style={{ flex: 1, minWidth: 0, fontFamily: F.display, fontSize: fs, color: C.ink, padding: 0 }}
      />
    </View>
  );
}

export function TextField({
  value,
  onChange,
  label,
  placeholder,
  autoFocus,
  big = false,
  maxLength = 30,
  onSubmit,
  style,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  placeholder?: string;
  autoFocus?: boolean;
  big?: boolean;
  maxLength?: number;
  onSubmit?: () => void;
  style?: ViewStyle;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={[
        {
          height: big ? 52 : 44,
          justifyContent: 'center',
          paddingHorizontal: 14,
          borderRadius: 14,
          backgroundColor: C.white,
          borderWidth: big || focused ? 1.5 : 1,
          borderColor: big || focused ? C.harbor : C.field,
        },
        style,
      ]}>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={C.inkFaint}
        autoFocus={autoFocus}
        maxLength={maxLength}
        autoCapitalize={big ? 'words' : 'sentences'}
        returnKeyType={onSubmit ? 'next' : 'done'}
        onSubmitEditing={onSubmit}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{ fontFamily: big ? F.bodySemi : F.bodyMed, fontSize: big ? 17 : 15, color: C.ink, padding: 0 }}
      />
    </View>
  );
}

/** Day of the month: tap to open the days, tap one to choose it. `null` = not chosen yet. */
export function DueDayInput({ value, onChange, label = 'Due' }: { value: number | null; onChange: (d: number) => void; label?: string }) {
  const [open, setOpen] = useState(value == null);
  return (
    <View style={{ gap: 8 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${label}: ${value ? onThe(value) : 'not chosen'}. Tap to change`}
        onPress={() => setOpen((o) => !o)}
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
        <T v="small" color={C.inkMuted}>
          {label}
        </T>
        <T v="bodySemi" color={C.link} style={{ fontSize: 14 }}>
          {value ? `${onThe(value)}${open ? '' : ' · change'}` : 'Pick a day'}
        </T>
      </Pressable>
      {open ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => {
            const on = d === value;
            return (
              <Pressable
                key={d}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={onThe(d)}
                onPress={() => {
                  onChange(d);
                  setOpen(false);
                }}
                style={{ width: `${100 / 7}%`, height: 42, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ minWidth: 36, height: 36, borderRadius: 18, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.harbor : 'transparent' }}>
                  <T v="small" color={on ? C.white : C.ink} style={{ fontFamily: F.bodySemi }}>
                    {d === 31 ? 'Last' : d}
                  </T>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      onPress={() => onChange(!on)}
      hitSlop={8}
      style={{
        width: 46,
        height: 28,
        borderRadius: R.pill,
        padding: 3,
        backgroundColor: on ? C.link : C.btnLine,
        alignItems: on ? 'flex-end' : 'flex-start',
        justifyContent: 'center',
      }}>
      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: C.white }} />
    </Pressable>
  );
}

export function AddChip({ label, onPress, dark = false }: { label: string; onPress: () => void; dark?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: R.pill,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: dark ? C.harborSoft : '#B8B1A2',
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}>
      <T v="small" color={dark ? C.onDark : C.ink} style={{ fontFamily: F.bodyMed }}>
        + {label}
      </T>
    </Pressable>
  );
}

export function LinkButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6} style={{ paddingVertical: 6, alignSelf: 'flex-start' }}>
      <T v="bodySemi" color={C.link} style={{ fontSize: 14 }}>
        {label}
      </T>
    </Pressable>
  );
}

/** Radio-style answer row (moods, credit card…) */
export function OptionRow({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 52,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 16,
        borderWidth: 1.5,
        borderColor: selected ? C.harbor : C.chipLine,
        backgroundColor: selected ? '#E6F6EE' : C.white,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}>
      <View
        style={{
          width: 18,
          height: 18,
          borderRadius: 9,
          borderWidth: 2,
          borderColor: selected ? C.harbor : C.chipLine,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {selected ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.harbor }} /> : null}
      </View>
      <T v="body" style={{ flex: 1, fontFamily: F.bodyMed }}>
        {label}
      </T>
    </Pressable>
  );
}

export function Segmented<K extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: K; label: string }[];
  /** null = not answered yet */
  value: K | null;
  onChange: (k: K) => void;
}) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: '#EDE9E0', borderRadius: R.pill, padding: 4 }}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.key)}
            style={{ flex: 1, height: 44, borderRadius: R.pill, backgroundColor: on ? C.white : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
            <T v="small" color={on ? C.ink : C.inkMuted} style={{ fontFamily: on ? F.bodySemi : F.bodyMed, fontSize: 14 }}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** White rounded list container with hairline separators handled by rows. */
export function ListCard({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return (
    <View style={[{ backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 2 }, style]}>
      {children}
    </View>
  );
}

export function Check({ on }: { on: boolean }) {
  return (
    <View
      style={{
        width: 22,
        height: 22,
        borderRadius: 7,
        borderWidth: 2,
        borderColor: on ? C.harbor : '#B8B1A2',
        backgroundColor: on ? C.harbor : C.white,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      {on ? <Icon name="check" size={14} color={C.white} strokeWidth={3.5} /> : null}
    </View>
  );
}

/** Inline editor for a named monthly amount (bill, loan, routine item, extra income). */
export function ItemEditor({
  item,
  currency,
  onPatch,
  onRemove,
  onDone,
  fixedName = false,
  needDue = true,
  dueLabel = 'Due',
  hint,
  extra,
}: {
  item: Item;
  currency: CurrencyCode;
  onPatch: (p: Partial<Item>) => void;
  onRemove: () => void;
  onDone: () => void;
  fixedName?: boolean;
  needDue?: boolean;
  dueLabel?: string;
  /** typical amount, shown greyed out and never saved */
  hint?: string;
  extra?: ReactNode;
}) {
  const problem = itemProblem(item, needDue);
  return (
    <Animated.View entering={FadeIn.duration(200)} style={{ gap: 10, paddingVertical: 10 }}>
      {fixedName ? null : <TextField label="Name" value={item.name} onChange={(name) => onPatch({ name })} placeholder="What is it?" autoFocus={!item.name} />}
      <AmountInput label={`${item.name || 'Item'} amount per month`} value={item.amount} onChange={(amount) => onPatch({ amount })} currency={currency} placeholder={hint ?? 'Amount per month'} autoFocus={!!item.name && !item.amount} />
      {needDue ? <DueDayInput value={item.dueDay} onChange={(dueDay) => onPatch({ dueDay })} label={dueLabel} /> : null}
      {extra}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Pressable accessibilityRole="button" onPress={onRemove} hitSlop={6} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40 }}>
          <Icon name="trash" size={16} color={C.coralInk} />
          <T v="small" color={C.coralInk} style={{ fontFamily: F.bodySemi }}>
            Remove
          </T>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !!problem }}
          disabled={!!problem}
          onPress={onDone}
          hitSlop={6}
          style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 4, flexShrink: 1 }}>
          <T v="small" color={problem ? C.inkMuted : C.link} style={{ fontFamily: F.bodySemi }}>
            {problem ?? 'Done'}
          </T>
        </Pressable>
      </View>
    </Animated.View>
  );
}

export function Divider() {
  return <View style={{ height: 1, backgroundColor: C.lineSoft }} />;
}

export function Spacer() {
  return <View style={{ flex: 1, minHeight: 8 }} />;
}

const DAY_LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const DAY_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ORDER: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

/** Mon…Sun work-day toggles. */
export function WeekdayToggles({ value, onChange }: { value: Weekday[]; onChange: (v: Weekday[]) => void }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 4 }}>
      {ORDER.map((d) => {
        const on = value.includes(d);
        return (
          <Pressable
            key={d}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            accessibilityLabel={`${DAY_FULL[d]}, ${on ? 'work day' : 'day off'}`}
            onPress={() => onChange(on ? value.filter((x) => x !== d) : [...value, d].sort())}
            style={({ pressed }) => ({
              flex: 1,
              maxWidth: 46,
              height: 54,
              borderRadius: 14,
              borderWidth: 1.5,
              borderColor: on ? C.harbor : C.chipLine,
              backgroundColor: on ? C.harbor : C.white,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              transform: [{ scale: pressed ? 0.95 : 1 }],
            })}>
            <T color={on ? C.mint : C.inkMuted} style={{ fontFamily: F.bodyBold, fontSize: 13 }}>
              {DAY_LETTER[d]}
            </T>
            <T color={on ? C.mint : C.inkMuted} style={{ fontFamily: F.bodySemi, fontSize: 12, lineHeight: 15 }}>
              {on ? 'Work' : 'Off'}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}
