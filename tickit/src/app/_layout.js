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
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { transitionFor } from '../navigation/transitions';
import { bootstrapData } from '../store/bootstrap';
import { useSession } from '../store/session';
import { useWorkspace } from '../store/workspace';
import { colors } from '../theme/tokens';

/**
 * Root layout and auth gate.
 *
 * The stack only paints once the session has been restored and the current
 * route agrees with it, so a signed-out user never sees the Today dashboard
 * appear and then get kicked out. Signed-out visitors stay on the landing,
 * sign-in and sign-up screens. A signed-in account gets a personal space
 * automatically, so Today is the first thing it sees; team workspaces are
 * optional and live behind the workspace switcher.
 */

const PUBLIC_ROUTES = new Set(['index', 'sign-in', 'sign-up']);
const AUTH_ROUTES = new Set(['sign-in', 'sign-up']);

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  const [bootstrapped, setBootstrapped] = useState(false);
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

  const route = segments[0] ?? 'index';
  const signedIn = session.status === 'authenticated';
  const isPublic = PUBLIC_ROUTES.has(route);

  // Hold the splash while the personal space loads, so a fresh sign-in never
  // flashes an empty dashboard.
  const workspaceLoading = signedIn && !session.demo && !workspace.ready;

  useEffect(() => {
    if (!bootstrapped) return;

    if (!signedIn) {
      if (!isPublic) router.replace('/sign-in');
      return;
    }

    if (workspaceLoading) return;

    if (AUTH_ROUTES.has(route) || route === 'index') {
      router.replace('/today');
    }
  }, [
    bootstrapped,
    signedIn,
    isPublic,
    route,
    workspaceLoading,
    router,
  ]);

  const settled = bootstrapped
    ? !signedIn
      ? isPublic
      : !isPublic && !workspaceLoading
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
      <Text style={styles.splashWord}>Tickit</Text>
      <ActivityIndicator size="small" color={colors.primaryContainer} />
    </View>
  );
}

const styles = StyleSheet.create({
  splash: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    backgroundColor: colors.surface,
  },
  splashWord: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.8,
    color: colors.primary,
  },
});