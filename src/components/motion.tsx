/** Small, purposeful motion used across the app. Everything stands still when the phone asks for reduced motion. */
import { useEffect, useRef, useState } from 'react';
import { type StyleProp, StyleSheet, type TextProps, View, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { T } from '@/components/ui';
import { C } from '@/theme/tokens';

const EASE = Easing.out(Easing.cubic);

/** A number that counts from what was on screen to its new value. */
export function CountUp({ value, format, duration = 650, ...text }: Omit<TextProps, 'children'> & { value: number; format: (n: number) => string; duration?: number; v?: 'display' | 'number' | 'h1' | 'h2' | 'h3'; color?: string }) {
  const still = useReducedMotion();
  const [shown, setShown] = useState(still ? value : 0);
  const from = useRef(still ? value : 0);

  useEffect(() => {
    if (still) return;
    const start = from.current;
    const whole = Number.isInteger(value);
    let t0 = 0;
    let id = requestAnimationFrame(function step(now: number) {
      if (!t0) t0 = now;
      const p = Math.min(1, (now - t0) / duration);
      const at = start + (value - start) * (1 - Math.pow(1 - p, 3));
      const n = p === 1 ? value : whole ? Math.round(at) : Math.round(at * 100) / 100;
      from.current = n;
      setShown(n);
      if (p < 1) id = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(id);
  }, [value, duration, still]);

  return <T {...text}>{format(still ? value : shown)}</T>;
}

/** A chart bar that grows up from the baseline. */
export function GrowBar({ height, color, delay = 0, radius = 6, style }: { height: number; color: string; delay?: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  const still = useReducedMotion();
  const h = useSharedValue(still ? height : 0);
  useEffect(() => {
    h.set(still ? height : withDelay(delay, withTiming(height, { duration: 450, easing: EASE })));
  }, [h, height, delay, still]);
  const grow = useAnimatedStyle(() => ({ height: h.get() }));
  return <Animated.View style={[{ width: '100%', backgroundColor: color, borderRadius: radius }, style, grow]} />;
}

/** A horizontal bar that fills from the left. */
export function FillBar({ value, color, track = C.lineSoft, height = 6, delay = 0 }: { value: number; color: string; track?: string; height?: number; delay?: number }) {
  const still = useReducedMotion();
  const to = Math.max(0, Math.min(1, value)) * 100;
  const w = useSharedValue(still ? to : 0);
  useEffect(() => {
    w.set(still ? to : withDelay(delay, withTiming(to, { duration: 550, easing: EASE })));
  }, [w, to, delay, still]);
  const fill = useAnimatedStyle(() => ({ width: `${w.get()}%` }));
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      <Animated.View style={[{ height: '100%', borderRadius: height / 2, backgroundColor: color }, fill]} />
    </View>
  );
}

const ArcPath = Animated.createAnimatedComponent(Path);
const Sun = Animated.createAnimatedComponent(Circle);

/**
 * The Daysure day arc: the sun crosses the sky as today's money is spent (0 = nothing spent, 1 = all of it).
 * Same shape as the logo.
 */
export function DayArc({ value, over = false, width = 280, stroke = 14, children }: { value: number; over?: boolean; width?: number; stroke?: number; children?: React.ReactNode }) {
  const still = useReducedMotion();
  const pad = stroke + 4;
  const r = width / 2 - pad;
  const cx = width / 2;
  const cy = r + pad;
  const len = Math.PI * r;
  const to = over ? 1 : Math.max(0, Math.min(1, value));
  const p = useSharedValue(still ? to : 0);
  useEffect(() => {
    p.set(still ? to : withTiming(to, { duration: 800, easing: EASE }));
  }, [p, to, still]);

  const d = `M${cx - r} ${cy}A${r} ${r} 0 0 1 ${cx + r} ${cy}`;
  const arc = useAnimatedProps(() => ({ strokeDashoffset: len * (1 - p.get()) }));
  const sun = useAnimatedProps(() => ({ cx: cx - r * Math.cos(Math.PI * p.get()), cy: cy - r * Math.sin(Math.PI * p.get()) }));
  const height = cy + stroke;
  return (
    <View style={{ width, height, alignSelf: 'center' }}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Path d={d} fill="none" stroke={C.harborLine} strokeWidth={stroke} strokeLinecap="round" />
        {to > 0 ? <ArcPath animatedProps={arc} d={d} fill="none" stroke={over ? C.coral : C.mint} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${len} ${len}`} /> : null}
        <Sun animatedProps={sun} r={stroke * 0.95} fill={C.gold} stroke={C.harbor} strokeWidth={5} />
      </Svg>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: pad + stroke + 10 }}>{children}</View>
    </View>
  );
}
