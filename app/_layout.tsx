import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { MysticText } from '@/components/mystic';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { getRouteAccess } from '@/features/auth/routeAccess';
import { LocalizationProvider } from '@/i18n/LocalizationProvider';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { useAppTheme } from '@/theme/useAppTheme';

const PWA_UPDATE_MESSAGE = 'ACTIVATE_UPDATE';
const PWA_UPDATE_READY_EVENT = 'tarot-journal:pwa-update-ready';
const PWA_UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000;

export const unstable_settings = { initialRouteName: '(tabs)' };

function useProductionServiceWorker() {
  useEffect(() => {
    if (
      Platform.OS !== 'web' ||
      process.env.NODE_ENV !== 'production' ||
      typeof navigator === 'undefined' ||
      !('serviceWorker' in navigator)
    ) {
      return;
    }

    let disposed = false;
    let registration: ServiceWorkerRegistration | null = null;

    const activateWaitingWorkerWhenSafe = () => {
      // A hidden page cannot be receiving draw or journal input. Waiting for
      // this point avoids replacing the active worker during a user action.
      if (document.visibilityState !== 'hidden') return;
      registration?.waiting?.postMessage({ type: PWA_UPDATE_MESSAGE });
    };

    const announceUpdateReady = () => {
      window.dispatchEvent(new Event(PWA_UPDATE_READY_EVENT));
      activateWaitingWorkerWhenSafe();
    };

    const watchInstallingWorker = () => {
      const installing = registration?.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          announceUpdateReady();
        }
      });
    };

    const checkForUpdate = () => {
      if (!disposed) void registration?.update().catch(() => undefined);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') activateWaitingWorkerWhenSafe();
      else checkForUpdate();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    const updateTimer = window.setInterval(checkForUpdate, PWA_UPDATE_CHECK_INTERVAL_MS);

    void navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((nextRegistration) => {
        if (disposed) return;
        registration = nextRegistration;
        registration.addEventListener('updatefound', watchInstallingWorker);
        if (registration.waiting && navigator.serviceWorker.controller) announceUpdateReady();
        checkForUpdate();
      })
      .catch(() => undefined);

    return () => {
      disposed = true;
      window.clearInterval(updateTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      registration?.removeEventListener('updatefound', watchInstallingWorker);
    };
  }, []);
}

function Navigator() {
  const { status, onboardingCompleted, mode } = useAuth();
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  if (status === 'loading')
    return (
      <View
        accessibilityLabel={t('auth.session.loadingAccessibilityLabel')}
        accessibilityRole="progressbar"
        style={[styles.loading, { backgroundColor: theme.colors.appBackground }]}
      >
        <ActivityIndicator color={theme.colors.accent} />
        <MysticText>{t('auth.session.restoring')}</MysticText>
      </View>
    );
  const access = getRouteAccess(status, onboardingCompleted);
  return (
    <View style={[styles.root, { backgroundColor: theme.colors.appBackground }]}>
      {mode === 'local' && status === 'localDevelopment' ? (
        <View style={[styles.banner, { backgroundColor: theme.colors.warning }]}>
          <MysticText style={{ color: theme.colors.buttonPrimaryText }}>
            {t('auth.localDevelopmentBanner')}
          </MysticText>
        </View>
      ) : null}
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: theme.colors.appBackground },
          headerShown: false,
        }}
      >
        <Stack.Protected guard={access.publicAuth}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={access.onboarding}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={access.privateData}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="topics" />
          <Stack.Screen name="readings" />
          <Stack.Screen name="questions" />
          <Stack.Screen name="reviews" />
          <Stack.Screen name="followups" />
          <Stack.Screen name="draw" />
          <Stack.Screen name="import" />
          <Stack.Screen name="onboarding-review" />
        </Stack.Protected>
        <Stack.Screen name="artwork" />
      </Stack>
      <StatusBar style={theme.statusBarStyle} />
    </View>
  );
}

export default function RootLayout() {
  useProductionServiceWorker();

  return (
    <ThemeProvider>
      <LocalizationProvider>
        <AuthProvider>
          <Navigator />
        </AuthProvider>
      </LocalizationProvider>
    </ThemeProvider>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1 },
  loading: {
    alignItems: 'center',
    flex: 1,
    gap: 12,
    justifyContent: 'center',
  },
  banner: { paddingHorizontal: 16, paddingVertical: 8 },
});
