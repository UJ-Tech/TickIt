import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Notifications from 'expo-notifications';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { transitionFor } from '../navigation/transitions';
import { bootstrapData } from '../store/bootstrap';
import { setFocusCadence } from '../store/focus';
import { useSession } from '../store/session';
import { hydrateWorkspaces, useWorkspace } from '../store/workspace';
import { colors } from '../theme/tokens';
import BrandLogo from '../components/warm/BrandLogo';

/**
 * Root layout and auth gate.
 *
 * The stack only paints once the session has been restored and the current
 * route agrees with it, so a signed-out user never sees the Today dashboard
 * appear and then get kicked out. Signed-out visitors stay on the landing,
 * sign-in and sign-up screens. A new account chooses its first workspace
 * before reaching Today; team workspaces remain optional thereafter.
 */

// `auth` holds the OAuth callback, which must stay reachable while signed out.
const PUBLIC_ROUTES = new Set([
  'index',
  'sign-in',
  'sign-up',
  'auth',
  'forgot-password',
  'reset-password',
  'legal',
]);
const AUTH_ROUTES = new Set(['sign-in', 'sign-up']);
// Signed-in users can still open a recovery link or ask for one; the splash must
// not cover those screens while the gate leaves them alone.
const RECOVERY_ROUTES = new Set(['forgot-password', 'reset-password']);

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  const [bootstrapped, setBootstrapped] = useState(false);
  // Bootstrap talks to the network. A slow call must never hold the launch
  // screen up, so the gate opens on its own after a short, bounded wait.
  const [bootTimedOut, setBootTimedOut] = useState(false);
  // Session restoration reads storage (and may refresh an expired token).
  // Until it resolves we cannot know whether the visitor is signed in, so the
  // public routes must not paint: showing onboarding and then yanking a
  // returning user to Today is exactly the flash this prevents.
  const [sessionTimedOut, setSessionTimedOut] = useState(false);
  const router = useRouter();
  const segments = useSegments();
  const session = useSession();
  const workspace = useWorkspace();

  useEffect(() => {
    let active = true;

    bootstrapData().finally(() => {
      if (active) setBootstrapped(true);
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setBootTimedOut(true), 1100);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setSessionTimedOut(true), 4000);
    return () => clearTimeout(timer);
  }, []);

  const route = segments[0] ?? 'index';
  const gateOpen = bootstrapped || bootTimedOut;
  const sessionKnown = session.status !== 'loading' || sessionTimedOut;
  const signedIn = session.status === 'authenticated';
  const isPublic = PUBLIC_ROUTES.has(route);
  const onAuthCallback = route === 'auth';

  // Hold the splash while workspace data loads, so a fresh sign-in never
  // flashes an empty dashboard or stale default workspace.
  const workspaceLoading = signedIn && !session.demo && !workspace.ready;
  const needsWorkspaceSetup =
    signedIn &&
    !session.demo &&
    workspace.ready &&
    workspace.workspaces.length === 0;

  // The workspace's focus rhythm drives the timer and the default block length.
  // Without this the saved cadence was decorative and every timer started at 25.
  useEffect(() => {
    if (!workspace.ready) return;
    const minutes = Number(workspace.cadence);
    if (Number.isFinite(minutes) && minutes > 0) setFocusCadence(minutes);
  }, [workspace.ready, workspace.cadence]);

  // A session can become active after the first bootstrap (Google callback,
  // password sign-in). Load the spaces then, or the splash would wait on a
  // hydration that never starts.
  useEffect(() => {
    if (!gateOpen || !signedIn || session.demo) return;
    if (!workspace.ready) hydrateWorkspaces();
  }, [gateOpen, signedIn, session.demo, workspace.ready]);

  useEffect(() => {
    // expo-notifications ships no web implementation and throws
    // `UnavailabilityError` from getLastNotificationResponse(), which would
    // crash the whole app in the browser before the first route paints.
    if (Platform.OS === 'web') return undefined;

    const openReminder = (response) => {
      const url = response?.notification?.request?.content?.data?.url;
      if (typeof url !== 'string' || !url.startsWith('com.tickit.app://')) return;
      const parsed = url.replace('com.tickit.app://', '/');
      router.push(parsed);
      Notifications.clearLastNotificationResponse();
    };

    const lastResponse = Notifications.getLastNotificationResponse();
    if (lastResponse) openReminder(lastResponse);
    const subscription = Notifications.addNotificationResponseReceivedListener(openReminder);
    return () => subscription.remove();
  }, [router]);

  useEffect(() => {
    if (!gateOpen || !sessionKnown) return;

    if (!signedIn) {
      if (!isPublic) router.replace('/sign-in');
      return;
    }

    // The callback screen completes the session and navigates itself. The gate
    // must not race it, and must not cover its error with the splash.
    if (onAuthCallback) return;

    if (workspaceLoading) return;

    if (needsWorkspaceSetup && route !== 'workspace-setup') {
      router.replace('/workspace-setup');
      return;
    }

    if (AUTH_ROUTES.has(route) || route === 'index') {
      router.replace('/today');
    }
  }, [
    gateOpen,
    sessionKnown,
    signedIn,
    isPublic,
    onAuthCallback,
    route,
    workspaceLoading,
    needsWorkspaceSetup,
    router,
  ]);

  const settled =
    gateOpen && sessionKnown
      ? !signedIn
        ? isPublic
        : onAuthCallback ||
          RECOVERY_ROUTES.has(route) ||
          (!isPublic && !workspaceLoading)
      : false;

  const ready = settled && (fontsLoaded || Boolean(fontError));

  // The navigator is always mounted so redirects above can run; the splash
  // covers it until the session, the route and the fonts all agree.
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <Stack
        screenOptions={({ route: routeName }) => ({
          headerShown: false,
          ...transitionFor(routeName),
          contentStyle: { backgroundColor: colors.surface },
        })}
      />
      {ready ? null : <Splash />}
    </SafeAreaProvider>
  );
}

function Splash() {
  return (
    <View style={styles.splash}>
      <View style={styles.splashLogoWrap}>
        <BrandLogo size={64} />
      </View>
      <Text style={styles.splashWord}>Tickit</Text>
      <Text style={styles.splashCaption}>Getting things ready</Text>
      <ActivityIndicator size="small" color={colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  splash: {
    // Not `StyleSheet.absoluteFillObject`: that helper is missing on React
    // Native 0.88 (web still shims it), so spell the insets out.
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    backgroundColor: colors.surface,
  },
  // The logo sits in a padded tile so rounded corners and the check badge have
  // breathing room; an 84px box around a 64px mark left almost none.
  splashLogoWrap: {
    width: 96,
    height: 96,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceContainerLowest,
    marginBottom: 4,
    padding: 6,
  },
  splashWord: {
    fontSize: 26,
    // Fixed height with room for the font's ascent/descent, so the wordmark
    // never gets its top sliced off on Android.
    lineHeight: 36,
    fontWeight: '800',
    letterSpacing: -0.8,
    color: colors.primary,
  },
  splashCaption: {
    marginTop: -8,
    marginBottom: 2,
    fontSize: 13,
    lineHeight: 20,
    color: colors.secondary,
  },
});
