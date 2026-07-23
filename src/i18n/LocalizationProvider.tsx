import { type PropsWithChildren, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { I18nextProvider } from 'react-i18next';

import { useAppTheme } from '@/theme/useAppTheme';
import i18n, { initializeI18n, resources } from './i18n';

export function LocalizationProvider({ children }: PropsWithChildren) {
  const { theme } = useAppTheme();
  const [ready, setReady] = useState(i18n.isInitialized);

  useEffect(() => {
    let active = true;
    void initializeI18n()
      .catch(async () => {
        if (!i18n.isInitialized) {
          await i18n.init({
            fallbackLng: 'en',
            interpolation: { escapeValue: false },
            lng: 'en',
            resources,
            returnNull: false,
          });
        }
      })
      .finally(() => {
        if (active && i18n.isInitialized) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!ready) {
    return (
      <View style={[styles.loading, { backgroundColor: theme.colors.backgroundDeep }]}>
        <ActivityIndicator color={theme.colors.moonlight} />
      </View>
    );
  }

  return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>;
}

const styles = StyleSheet.create({
  loading: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
});
