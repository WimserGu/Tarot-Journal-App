import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { MysticText } from '@/components/mystic';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { getRouteAccess } from '@/features/auth/routeAccess';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { useAppTheme } from '@/theme/useAppTheme';

export const unstable_settings = { initialRouteName: '(tabs)' };

function Navigator() {
  const { status, onboardingCompleted, mode } = useAuth();
  const { theme } = useAppTheme();
  if (status === 'loading')
    return (
      <View
        accessibilityLabel="Loading session"
        accessibilityRole="progressbar"
        style={[styles.loading, { backgroundColor: theme.colors.backgroundDeep }]}
      >
        <ActivityIndicator color={theme.colors.moonlight} />
        <MysticText>正在恢复会话…</MysticText>
      </View>
    );
  const access = getRouteAccess(status, onboardingCompleted);
  return (
    <View style={[styles.root, { backgroundColor: theme.colors.backgroundDeep }]}>
      {mode === 'local' && status === 'localDevelopment' ? (
        <View style={[styles.banner, { backgroundColor: theme.colors.warning }]}>
          <MysticText style={{ color: theme.colors.backgroundDeep }}>
            Local Development Mode · Data is stored on this device
          </MysticText>
        </View>
      ) : null}
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: theme.colors.backgroundDeep },
          headerShown: false,
        }}
      >
        <Stack.Screen name="artwork" />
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
      </Stack>
      <StatusBar style="light" />
    </View>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Navigator />
      </AuthProvider>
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
