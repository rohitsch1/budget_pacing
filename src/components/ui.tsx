/**
 * Shared UI primitives for Daysure. Every screen should build from these so the look stays consistent
 * with the approved design (paper background, harbor ink, mint accent, Space Grotesk numbers).
 */
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { type ReactNode, useEffect } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  type TextProps,
  type TextStyle,
  View,
  type ViewStyle,
} from "react-native";
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { C, F, R, S, SHADOW } from "@/theme/tokens";

// ---------- Text ----------
type TVariant =
  | "display"
  | "h1"
  | "h2"
  | "h3"
  | "body"
  | "bodySemi"
  | "small"
  | "label"
  | "caption"
  | "number";
const tStyles: Record<TVariant, TextStyle> = {
  display: {
    fontFamily: F.display,
    fontSize: 56,
    lineHeight: 60,
    letterSpacing: -1,
  },
  number: {
    fontFamily: F.display,
    fontSize: 46,
    lineHeight: 50,
    letterSpacing: -0.8,
  },
  h1: {
    fontFamily: F.display,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: -0.6,
  },
  h2: {
    fontFamily: F.display,
    fontSize: 22,
    lineHeight: 27,
    letterSpacing: -0.3,
  },
  h3: { fontFamily: F.bodySemi, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: F.body, fontSize: 15, lineHeight: 22 },
  bodySemi: { fontFamily: F.bodySemi, fontSize: 15, lineHeight: 21 },
  small: { fontFamily: F.body, fontSize: 13, lineHeight: 19 },
  label: {
    fontFamily: F.bodyBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.5,
  },
  caption: { fontFamily: F.body, fontSize: 12, lineHeight: 16 },
};

export function T({
  v = "body",
  color = C.ink,
  style,
  ...rest
}: TextProps & { v?: TVariant; color?: string }) {
  return <Text {...rest} style={[tStyles[v], { color }, style]} />;
}

// ---------- Screen ----------
export function Screen({
  children,
  scroll = false,
  dark = false,
  padded = true,
  footer,
  style,
}: {
  children: ReactNode;
  scroll?: boolean;
  dark?: boolean;
  padded?: boolean;
  footer?: ReactNode;
  style?: ViewStyle;
}) {
  const insets = useSafeAreaInsets();
  const bg = dark ? C.harbor : C.paper;
  const inner: ViewStyle = {
    paddingHorizontal: padded ? S.gutter : 0,
    paddingTop: 8,
    gap: 14,
  };
  return (
    <View style={{ flex: 1, backgroundColor: bg, paddingTop: insets.top }}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[inner, { paddingBottom: 24 }, style]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, inner, style]}>{children}</View>
      )}
      {footer ? (
        <View
          style={{
            paddingHorizontal: S.gutter,
            paddingTop: 8,
            paddingBottom: insets.bottom + 16,
            gap: 8,
          }}
        >
          {footer}
        </View>
      ) : null}
    </View>
  );
}

// ---------- Header ----------
export function Header({
  title,
  onBack,
  close = false,
  right,
  dark = false,
}: {
  title?: string;
  onBack?: () => void;
  close?: boolean;
  right?: ReactNode;
  dark?: boolean;
}) {
  const ink = dark ? C.onDark : C.ink;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        minHeight: 44,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={close ? "Close" : "Back"}
        hitSlop={8}
        onPress={
          onBack ??
          (() => (router.canGoBack() ? router.back() : router.replace("/")))
        }
        style={{
          width: 44,
          height: 44,
          alignItems: "center",
          justifyContent: "center",
          marginLeft: -10,
        }}
      >
        <Icon name={close ? "close" : "back"} color={ink} />
      </Pressable>
      <T v="h3" color={ink} style={{ flex: 1 }} numberOfLines={1}>
        {title ?? ""}
      </T>
      {right}
    </View>
  );
}

// ---------- Buttons ----------
type BtnKind = "primary" | "secondary" | "ghost" | "mint" | "onDark";
export function Button({
  label,
  onPress,
  kind = "primary",
  disabled = false,
  loading = false,
  style,
  small = false,
}: {
  label: string;
  onPress?: () => void;
  kind?: BtnKind;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  small?: boolean;
}) {
  const k = {
    primary: { bg: C.harbor, fg: C.white, bd: C.harbor },
    mint: { bg: C.mint, fg: C.harbor, bd: C.mint },
    secondary: { bg: "transparent", fg: C.ink, bd: C.btnLine },
    ghost: { bg: "transparent", fg: C.link, bd: "transparent" },
    onDark: { bg: "transparent", fg: C.onDark, bd: C.harborSoft },
  }[kind];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        {
          height: small ? 44 : 56,
          borderRadius: R.pill,
          backgroundColor: off && kind === "primary" ? C.chipLine : k.bg,
          borderWidth: 1,
          borderColor: off && kind === "primary" ? C.chipLine : k.bd,
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: 18,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={k.fg} />
      ) : (
        <T
          v="bodySemi"
          color={off && kind === "primary" ? C.inkMuted : k.fg}
          style={{ fontSize: small ? 14 : 16 }}
        >
          {label}
        </T>
      )}
    </Pressable>
  );
}

export function Chip({
  label,
  selected = false,
  onPress,
  icon,
  style,
}: {
  label: string;
  selected?: boolean;
  icon?: string;
  onPress?: () => void;
  style?: ViewStyle;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      hitSlop={{ top: 5, bottom: 5, left: 3, right: 3 }}
      onPress={onPress}
      style={({ pressed }) => [
        {
          height: 38,
          paddingHorizontal: 14,
          borderRadius: R.pill,
          borderWidth: 1,
          borderColor: selected ? C.harbor : C.chipLine,
          backgroundColor: selected ? C.harbor : C.white,
          flexDirection: "row",
          gap: 6,
          alignItems: "center",
          justifyContent: "center",
          transform: [{ scale: pressed ? 0.97 : 1 }],
        },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={16} color={selected ? C.mint : C.inkMuted} /> : null}
      <T
        v="small"
        color={selected ? C.white : C.ink}
        style={{ fontFamily: F.bodySemi }}
      >
        {label}
      </T>
    </Pressable>
  );
}

export function Pill({
  label,
  bg,
  fg,
  style,
}: {
  label: string;
  bg: string;
  fg: string;
  style?: ViewStyle;
}) {
  return (
    <View
      style={[
        {
          alignSelf: "flex-start",
          paddingHorizontal: 10,
          paddingVertical: 4,
          borderRadius: R.pill,
          backgroundColor: bg,
        },
        style,
      ]}
    >
      <T v="caption" color={fg} style={{ fontFamily: F.bodyBold }}>
        {label}
      </T>
    </View>
  );
}

export function Card({
  children,
  style,
  dark = false,
}: {
  children: ReactNode;
  style?: ViewStyle;
  dark?: boolean;
}) {
  return (
    <View
      style={[
        {
          backgroundColor: dark ? C.harbor : C.white,
          borderRadius: R.lg,
          borderWidth: dark ? 0 : 1,
          borderColor: C.lineSoft,
          boxShadow: dark ? undefined : SHADOW,
          padding: 18,
          gap: 8,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Daysure speaking — chat-style bubble used in onboarding. */
export function PaceBubble({
  children,
  style,
}: {
  children: ReactNode;
  style?: ViewStyle;
}) {
  return (
    <View
      style={[
        { flexDirection: "row", gap: 10, alignItems: "flex-start" },
        style,
      ]}
    >
      <DaysureMark size={30} />
      <View
        style={{
          flex: 1,
          backgroundColor: C.white,
          borderRadius: 18,
          borderTopLeftRadius: 6,
          borderWidth: 1,
          borderColor: C.line,
          paddingHorizontal: 14,
          paddingVertical: 12,
        }}
      >
        {typeof children === "string" ? <T v="body">{children}</T> : children}
      </View>
    </View>
  );
}

/** User's reply bubble (right aligned, harbor) */
export function ReplyBubble({ text }: { text: string }) {
  return (
    <View
      style={{
        alignSelf: "flex-end",
        maxWidth: "80%",
        backgroundColor: C.harbor,
        borderRadius: 18,
        borderTopRightRadius: 6,
        paddingHorizontal: 14,
        paddingVertical: 10,
      }}
    >
      <T v="body" color={C.white}>
        {text}
      </T>
    </View>
  );
}

/** The Daysure logo: the day's arc, with the sun showing how far through it you are. */
export function DaysureMark({ size = 30 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 96 96">
      <Rect width={96} height={96} rx={24} fill="#155060" />
      <Path d="M18 64a30 30 0 0 1 60 0" fill="none" stroke="#2F7384" strokeWidth={8} strokeLinecap="round" />
      <Path d="M18 64a30 30 0 0 1 47-24.7" fill="none" stroke={C.mint} strokeWidth={8} strokeLinecap="round" />
      <Circle cx={65} cy={39.3} r={9} fill={C.gold} stroke="#155060" strokeWidth={4} />
      <Path d="M14 76h68" stroke="#EEF6F5" strokeWidth={6} strokeLinecap="round" />
    </Svg>
  );
}

const RingArc = Animated.createAnimatedComponent(Circle);

/** Progress ring: value 0..1 of remaining. */
export function Ring({
  size = 240,
  stroke = 18,
  value,
  color = C.mint,
  track = C.lineSoft,
  children,
}: {
  size?: number;
  stroke?: number;
  value: number;
  color?: string;
  track?: string;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  const still = useReducedMotion();
  const p = useSharedValue(still ? v : 0);
  useEffect(() => {
    p.set(still ? v : withTiming(v, { duration: 500, easing: Easing.out(Easing.cubic) }));
  }, [p, v, still]);
  const arc = useAnimatedProps(() => ({ strokeDashoffset: circ * (1 - p.get()) }));
  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={track}
          strokeWidth={stroke}
          fill="none"
        />
        {v > 0 ? (
          <RingArc
            animatedProps={arc}
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${circ} ${circ}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
      <View style={{ alignItems: "center", paddingHorizontal: stroke + 14 }}>
        {children}
      </View>
    </View>
  );
}

export function Bar({
  value,
  color = C.mint,
  track = C.line,
  height = 8,
}: {
  value: number;
  color?: string;
  track?: string;
  height?: number;
}) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <View
      style={{
        height,
        borderRadius: height / 2,
        backgroundColor: track,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          width: `${v * 100}%`,
          height: "100%",
          backgroundColor: color,
          borderRadius: height / 2,
        }}
      />
    </View>
  );
}

// ---------- Icons (stroke, 24 grid) ----------
const ICONS: Record<string, string> = {
  back: "M15 18l-6-6 6-6",
  close: "M6 6l12 12M18 6L6 18",
  plus: "M12 5v14M5 12h14",
  check: "M5 12l5 5 9-10",
  chevron: "M9 6l6 6-6 6",
  today: "M5 16a7 7 0 0 1 14 0M3 20h18M12 3v2M4.6 6.6l1.4 1.4M19.4 6.6L18 8",
  food: "M4 3v4a3 3 0 0 0 6 0V3M7 3v18M17 21v-7h-3c0-6 1-10 3-11z",
  car: "M5 17h14v-5l-2-5.5H7L5 12zM5 12h14M6 17v2M18 17v2M8.5 14.5h.01M15.5 14.5h.01",
  basket: "M3 10h18l-2 10H5zM8 10l3-6M16 10l-3-6M9.5 14v2.5M14.5 14v2.5",
  bag: "M5 8h14l1 13H4zM8.5 8V7a3.5 3.5 0 0 1 7 0v1",
  ticket: "M4 7h16v3.5a1.5 1.5 0 0 0 0 3V17H4v-3.5a1.5 1.5 0 0 0 0-3zM14 7.5v1.5M14 11.2v1.6M14 15v1.5",
  heart: "M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20z",
  receipt: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9.5 8h5M9.5 12h5",
  tag: "M4 4h8l8 8-8 8-8-8zM8 8h.01",
  income: "M12 4v10M8 10.5l4 4 4-4M5 19h14",
  home: "M4 11l8-7 8 7v9H4zM10 20v-6h4v6",
  gift: "M5 11h14v9H5zM4 7h16v4H4zM12 7v13M12 7S8 7 8 4.9 11.200 3 12 7zM12 7s4 0 4-2.100S12.800 3 12 7z",
  coffee: "M5 9h11v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10h2a2.500 2.500 0 0 1 0 5h-2M8.500 3v2.500M12.500 3v2.500",
  book: "M12 6c-2-1.500-5-2-8-2v14c3 0 6 .5 8 2 2-1.500 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14",
  plane: "M21 3L3 10l7 4 4 7zM10 14l5-5",
  paw: "M12 12c-2.500 0-4.800 2.600-4.800 4.900 0 3.200 2.900 2.100 4.800 2.100s4.800 1.100 4.800-2.100C16.800 14.600 14.500 12 12 12zM5 9a1.400 1.700 0 1 0 .01 0M9.300 4.500a1.400 1.800 0 1 0 .01 0M14.700 4.500a1.400 1.800 0 1 0 .01 0M19 9a1.400 1.700 0 1 0 .01 0",
  backspace: "M9 5h12v14H9l-6-7zM12.500 9.500l5 5M17.500 9.500l-5 5",
  list: "M4 6h16M4 12h16M4 18h10",
  calendar: "M4 5h16v15H4zM4 10h16M9 3v4M15 3v4",
  chart: "M5 20V10M12 20V4M19 20v-7",
  search: "M11 4a7 7 0 1 0 0.01 0M20 20l-3.5-3.5",
  image: "M4 4h16v16H4zM4 15l4-4 5 5M14 13l2-2 4 4",
  lock: "M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3",
  info: "M12 3a9 9 0 1 0 0.01 0M12 8v5M12 16v.5",
  edit: "M4 20h4L19 9l-4-4L4 16v4z",
  down: "M12 5v14M6 13l6 6 6-6",
  bell: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0",
  card: "M3 6h18v13H3zM3 10h18",
  pin: "M12 17v5M8 3h8l-1 7 3 3H6l3-3z",
  share: "M12 3v12M7 8l5-5 5 5M5 14v6h14v-6",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  settings: "M12 9a3 3 0 1 0 0.01 0M4 12h2M18 12h2M12 4v2M12 18v2",
  star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
};
export function Icon({
  name,
  size = 22,
  color = C.ink,
  strokeWidth = 2,
}: {
  name: keyof typeof ICONS | string;
  size?: number;
  color?: string;
  strokeWidth?: number;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Path d={ICONS[name] ?? ICONS.info} />
    </Svg>
  );
}

/** Numeric keypad used by Add expense and the "type the amount" fallback. */
export function Keypad({
  value,
  onChange,
  maxLen = 8,
}: {
  value: string;
  onChange: (v: string) => void;
  maxLen?: number;
}) {
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "del"];
  const press = (k: string) => {
    Haptics.selectionAsync().catch(() => {});
    let a = value;
    if (k === "del") a = a.slice(0, -1);
    else if (k === ".") {
      if (!a.includes(".")) a = (a || "0") + ".";
    } else if (a.includes(".") && a.split(".")[1].length >= 2) return;
    else if (a.includes(".") || a.length < maxLen) a = a === "0" ? k : a + k;
    onChange(a);
  };
  const rows = [
    keys.slice(0, 3),
    keys.slice(3, 6),
    keys.slice(6, 9),
    keys.slice(9, 12),
  ];
  return (
    <View style={{ gap: 8 }}>
      {rows.map((row) => (
        <View key={row.join("")} style={{ flexDirection: "row", gap: 8 }}>
          {row.map((k) => (
            <Pressable
              key={k}
              accessibilityRole="button"
              accessibilityLabel={k === "del" ? "Delete" : k}
              onPress={() => press(k)}
              style={({ pressed }) => ({
                flex: 1,
                height: 54,
                borderRadius: 16,
                backgroundColor: pressed ? C.lineSoft : C.white,
                alignItems: "center",
                justifyContent: "center",
              })}
            >
              {k === "del" ? (
                <Icon name="backspace" size={24} />
              ) : (
                <T v="h2" style={{ fontSize: 24 }}>
                  {k}
                </T>
              )}
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}
