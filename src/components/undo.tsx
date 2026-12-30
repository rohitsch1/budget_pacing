/** "Saved · Undo": one short-lived bar above the tab bar, so a wrong tap can be taken back without a warning pop-up. */
import { useEffect, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { T } from '@/components/ui';
import { C, F } from '@/theme/tokens';

interface Notice {
  id: number;
  text: string;
  undo: () => void;
}

const SHOW_MS = 7000;
let current: Notice | null = null;
let nextId = 1;
const listeners = new Set<() => void>();
const set = (n: Notice | null) => {
  current = n;
  listeners.forEach((l) => l());
};

export function showUndo(text: string, undo: () => void) {
  set({ id: nextId++, text, undo });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function UndoBar() {
  const n = useSyncExternalStore(subscribe, () => current, () => null);
  useEffect(() => {
    if (!n) return;
    AccessibilityInfo.announceForAccessibility(`${n.text}. Undo is available.`);
    const t = setTimeout(() => current?.id === n.id && set(null), SHOW_MS);
    return () => clearTimeout(t);
  }, [n]);
  if (!n) return null;
  return (
    <Animated.View key={n.id} entering={FadeInDown.duration(200)} style={{ backgroundColor: C.paper, paddingHorizontal: 12, paddingBottom: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.ink, borderRadius: 14, paddingLeft: 16, minHeight: 48 }}>
        <T v="small" color={C.white} style={{ flex: 1, paddingVertical: 8 }} numberOfLines={2}>
          {n.text}
        </T>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Undo"
          onPress={() => {
            set(null);
            n.undo();
          }}
          style={({ pressed }) => ({ minHeight: 48, justifyContent: 'center', paddingHorizontal: 18, opacity: pressed ? 0.6 : 1 })}>
          <T v="small" color={C.mint} style={{ fontFamily: F.bodyBold }}>
            Undo
          </T>
        </Pressable>
      </View>
    </Animated.View>
  );
}
