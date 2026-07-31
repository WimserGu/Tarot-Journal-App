import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { Alert, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  GlassPanel,
  MoonButton,
  MysticHeader,
  MysticScreen,
  MysticText,
  SectionLabel,
} from '@/components/mystic';
import { useAuth } from '@/features/auth/AuthProvider';
import { changeAppLanguage } from '@/i18n/i18n';
import { type AppLanguage, normalizeLanguage } from '@/i18n/languagePreference';
import { journalStore } from '@/repositories/mockJournalStore';
import { registeredAppThemes } from '@/theme/themeRegistry';
import { useAppTheme } from '@/theme/useAppTheme';

export default function SettingsScreen() {
  const router = useRouter();
  const { mode, signOut } = useAuth();
  const { theme, themePreference, setThemePreference } = useAppTheme();
  const { i18n, t } = useTranslation();
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [languageWarning, setLanguageWarning] = useState(false);
  const currentLanguage = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';

  const switchLanguage = async (language: AppLanguage) => {
    if (language === currentLanguage) return;
    setLanguageWarning(false);
    const persisted = await changeAppLanguage(language);
    if (!persisted) setLanguageWarning(true);
  };

  const themes = registeredAppThemes();

  const resetTestData = () => {
    Alert.alert(t('settings.resetData.title'), t('settings.resetData.body'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.reset'),
        style: 'destructive',
        onPress: () => {
          void journalStore.resetToSeed().then(
            () => setResetMessage(t('settings.resetData.success')),
            () => setResetMessage(t('settings.resetData.failure')),
          );
        },
      },
    ]);
  };

  return (
    <MysticScreen maxWidth={760} scroll>
      <MysticHeader
        eyebrow={t('settings.eyebrow')}
        subtitle={t('settings.subtitle')}
        title={t('settings.title')}
      />
      {mode === 'local' ? (
        <GlassPanel variant="elevated">
          <MysticText variant="sectionTitle">{t('common.localDevelopmentMode')}</MysticText>
          <MysticText variant="caption">{t('common.localDataNotice')}</MysticText>
        </GlassPanel>
      ) : null}
      <SectionLabel
        description={t('settings.theme.description')}
        title={t('settings.theme.title')}
      />
      <GlassPanel>
        {themes.map((appTheme) => {
          const selected = appTheme.id === themePreference;
          return (
            <Pressable
              key={appTheme.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => void setThemePreference(appTheme.id)}
              style={({ pressed }) => ({
                backgroundColor: selected ? theme.colors.cardSelected : theme.colors.surfaceMuted,
                borderColor: selected ? theme.colors.accent : theme.colors.border,
                borderRadius: theme.radii.lg,
                borderWidth: theme.borders.hairline,
                gap: theme.spacing.sm,
                opacity: pressed ? theme.opacity.pressed : 1,
                padding: theme.spacing.md,
              })}
            >
              <View
                style={{
                  alignItems: 'center',
                  flexDirection: 'row',
                  gap: theme.spacing.sm,
                  justifyContent: 'space-between',
                }}
              >
                <View style={{ flex: 1, gap: theme.spacing.xs }}>
                  <MysticText variant="cardTitle">
                    {t(`settings.theme.options.${appTheme.id}.name`)}
                  </MysticText>
                  <MysticText variant="caption">
                    {t(`settings.theme.options.${appTheme.id}.description`)}
                  </MysticText>
                </View>
                {selected ? (
                  <Ionicons color={theme.colors.accent} name="checkmark-circle" size={22} />
                ) : (
                  <Ionicons color={theme.colors.textMuted} name="ellipse-outline" size={22} />
                )}
              </View>
              <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
                {appTheme.previewColors.map((color) => (
                  <View
                    key={`${appTheme.id}-${color}`}
                    style={{
                      backgroundColor: color,
                      borderColor: theme.colors.borderStrong,
                      borderRadius: theme.radii.pill,
                      borderWidth: 1,
                      height: 18,
                      width: 18,
                    }}
                  />
                ))}
              </View>
              <View
                style={{
                  backgroundColor: appTheme.colors.surface,
                  borderColor: appTheme.colors.borderStrong,
                  borderRadius: theme.radii.md,
                  borderWidth: theme.borders.hairline,
                  gap: theme.spacing.xs,
                  padding: theme.spacing.sm,
                }}
              >
                <MysticText
                  style={{ color: appTheme.colors.textMuted }}
                  variant="caption"
                >
                  {t('settings.theme.previewLabel')}
                </MysticText>
                <MysticText style={{ color: appTheme.colors.textPrimary }} variant="body">
                  {t('settings.theme.previewTitle')}
                </MysticText>
                <View style={{ flexDirection: 'row', gap: theme.spacing.xs }}>
                  <View
                    style={{
                      backgroundColor: appTheme.colors.buttonPrimaryBackground,
                      borderRadius: theme.radii.pill,
                      height: 8,
                      width: 44,
                    }}
                  />
                  <View
                    style={{
                      backgroundColor: appTheme.colors.surfaceElevated,
                      borderColor: appTheme.colors.border,
                      borderRadius: theme.radii.pill,
                      borderWidth: 1,
                      height: 8,
                      width: 28,
                    }}
                  />
                </View>
              </View>
            </Pressable>
          );
        })}
      </GlassPanel>
      <SectionLabel title={t('settings.language.title')} />
      <GlassPanel>
        <MoonButton
          label={t('settings.language.simplifiedChinese')}
          onPress={() => void switchLanguage('zh-CN')}
          selected={currentLanguage === 'zh-CN'}
          variant={currentLanguage === 'zh-CN' ? 'primary' : 'secondary'}
        />
        <MoonButton
          label={t('settings.language.english')}
          onPress={() => void switchLanguage('en')}
          selected={currentLanguage === 'en'}
          variant={currentLanguage === 'en' ? 'primary' : 'secondary'}
        />
        {languageWarning ? (
          <MysticText accessibilityLiveRegion="polite" variant="caption">
            {t('settings.language.persistenceWarning')}
          </MysticText>
        ) : null}
      </GlassPanel>
      <SectionLabel title={t('settings.journalAndReview')} />
      <GlassPanel>
        <MoonButton
          label={t('settings.reviews')}
          onPress={() => router.push('/reviews' as Href)}
          variant="secondary"
        />
        <MoonButton
          label={t('settings.importHistory')}
          onPress={() => router.push('/import' as Href)}
          variant="secondary"
        />
      </GlassPanel>
      <SectionLabel title={t('settings.aboutAndOnboarding')} />
      <GlassPanel>
        <MoonButton
          label={t('settings.onboardingReview')}
          onPress={() => router.push('/onboarding-review')}
          variant="secondary"
        />
        <MoonButton
          label={t('settings.artwork')}
          onPress={() => router.push('/artwork' as Href)}
          variant="secondary"
        />
      </GlassPanel>
      <MoonButton
        label={mode === 'local' ? t('settings.localExit') : t('settings.signOut')}
        onPress={() => void signOut()}
        variant="ghost"
      />
      {__DEV__ ? (
        <View style={{ gap: theme.spacing.sm }}>
          <MoonButton
            label={t('settings.resetData.trigger')}
            onPress={resetTestData}
            variant="destructive"
          />
          {resetMessage ? <MysticText variant="caption">{resetMessage}</MysticText> : null}
        </View>
      ) : null}
    </MysticScreen>
  );
}
