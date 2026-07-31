import { StatusBar } from 'expo-status-bar';
import type { PropsWithChildren, Ref } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemeDecoration } from '@/theme/ThemeDecoration';
import { useAppTheme } from '@/theme/useAppTheme';

type MysticScreenProps = PropsWithChildren<{
  bottomSafeArea?: boolean;
  directionalLockEnabled?: boolean;
  maxWidth?: number;
  onScrollBeginDrag?: () => void;
  scroll?: boolean;
  scrollEnabled?: boolean;
  scrollRef?: Ref<ScrollView>;
  topGlow?: boolean;
}>;

export function MysticScreen({
  bottomSafeArea = true,
  children,
  directionalLockEnabled = false,
  maxWidth = 1040,
  onScrollBeginDrag,
  scroll = false,
  scrollEnabled = true,
  scrollRef,
  topGlow = true,
}: MysticScreenProps) {
  const { theme } = useAppTheme();
  const content = (
    <View
      style={[
        styles.content,
        {
          gap: theme.spacing.lg,
          maxWidth,
          paddingBottom: theme.spacing.xxl,
          paddingHorizontal: theme.spacing.lg,
          paddingTop: theme.spacing.lg,
        },
      ]}
    >
      {children}
    </View>
  );

  return (
    <SafeAreaView
      edges={bottomSafeArea ? undefined : ['top', 'left', 'right']}
      style={[styles.safeArea, { backgroundColor: theme.colors.appBackground }]}
    >
      <StatusBar style={theme.statusBarStyle} />
      <ThemeDecoration topGlow={topGlow} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboard}
      >
        {scroll ? (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            directionalLockEnabled={directionalLockEnabled}
            keyboardShouldPersistTaps="handled"
            onScrollBeginDrag={onScrollBeginDrag}
            ref={scrollRef}
            scrollEnabled={scrollEnabled}
          >
            {content}
          </ScrollView>
        ) : (
          content
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { alignSelf: 'center', flexGrow: 1, width: '100%' },
  keyboard: { flex: 1 },
  safeArea: { flex: 1 },
  scrollContent: { flexGrow: 1 },
});
