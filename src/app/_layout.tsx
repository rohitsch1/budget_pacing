import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import {
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { router, Stack, type ErrorBoundaryProps, type Href } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Alert, AppState, Platform, Pressable, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { shareBackup } from '@/features/backup';
import { onPlusChange } from '@/features/plus/state';
import { startBilling } from '@/features/plus/billing';
import { scheduleReminders } from '@/features/reminders';
import { updateWidget } from '@/widget/update';
import { clearStorageProblem, getState, storageProblem, subscribe } from '@/store';
import { C } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

/**
 * Keep the morning "You can spend X today" reminders in step with the plan: reschedule (debounced)
 * whenever the profile or entries change, once on start, and whenever the app comes back to the
 * foreground (the day may have rolled over).
 */
function useReminderSync() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let last = getState();
    const run = () => {
      const s = getState();
      if (s.onboarded) void scheduleReminders(s.profile);
      updateWidget();
    };
    const later = (ms = 1500) => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(run, ms);
    };
    const unsub = subscribe(() => {
      const s = getState();
      if (s.profile !== last.profile || s.entries !== last.entries || s.onboarded !== last.onboarded) later();
      last = s;
    });
    const unplus = onPlusChange(() => later());
    const app = AppState.addEventListener('change', (st) => {
      if (st === 'active') later(300);
    });
    later(500);
    return () => {
      if (timer) clearTimeout(timer);
      unsub();
      unplus();
      app.remove();
    };
  }, []);
}

/** Turns on subscriptions when this build has a billing key. */
function useBilling() {
  useEffect(() => startBilling(), []);
}

const LINKS = ['/', '/add-expense', '/paywall'];

/** Opens the screen a tapped reminder is about. Rendered next to the navigator so it is ready to navigate. */
function ReminderLinks() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const open = (r: Notifications.NotificationResponse | null) => {
      const url = r?.notification.request.content.data?.url;
      if (typeof url !== 'string' || !LINKS.includes(url)) return;
      Notifications.clearLastNotificationResponse();
      if (getState().onboarded) router.navigate(url as Href);
    };
    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, []);
  return null;
}

/** Says so when saved data couldn't be read, or when a change couldn't be saved. */
function StorageNotice() {
  useEffect(() => {
    let told: string | null = null;
    const check = () => {
      const p = storageProblem();
      if (p === told) return;
      told = p;
      if (p === 'unreadable') {
        clearStorageProblem();
        Alert.alert(
          "We couldn't open your saved data",
          'The file on this phone is damaged, so the app has started fresh. If you made a backup, choose “Restore from backup” on the first screen. The damaged copy has been kept.',
        );
      } else if (p === 'unsaved') {
        Alert.alert("Your last change wasn't saved", 'Your phone may be out of storage. Free up some space, then make the change again before closing the app.');
      }
    };
    check();
    return subscribe(check);
  }, []);
  return null;
}

/** Shown instead of a blank or closed app when something unexpected breaks. Plain views only, so it can't fail too. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);
  const button = { minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 } as const;
  return (
    <View style={{ flex: 1, backgroundColor: C.paper, justifyContent: 'center', padding: 24, gap: 14 }}>
      <Text accessibilityRole="header" style={{ fontSize: 24, fontWeight: '700', color: C.ink }}>
        Something went wrong
      </Text>
      <Text style={{ fontSize: 16, lineHeight: 23, color: C.inkMuted }}>
        Your plan and spends are still on this phone. Try again. If it keeps happening, save a backup first.
      </Text>
      <Text style={{ fontSize: 13, color: C.inkMuted }}>{`Details: ${error.message}`}</Text>
      <Pressable accessibilityRole="button" onPress={retry} style={[button, { backgroundColor: C.harbor }]}>
        <Text style={{ color: C.white, fontSize: 16, fontWeight: '600' }}>Try again</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => shareBackup().catch(() => Alert.alert("Couldn't make a backup", 'Please try again.'))}
        style={[button, { borderWidth: 1, borderColor: C.btnLine }]}>
        <Text style={{ color: C.ink, fontSize: 16, fontWeight: '600' }}>Save a backup</Text>
      </Pressable>
    </View>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });

  useReminderSync();
  useBilling();

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.paper }, animation: 'slide_from_right' }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="add-expense" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="add-income" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="share/handle" options={{ presentation: 'transparentModal', animation: 'fade' }} />
          <Stack.Screen name="paywall" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="settings" />
          <Stack.Screen name="goals" />
          <Stack.Screen name="categories" />
        </Stack>
        <ReminderLinks />
        <StorageNotice />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
