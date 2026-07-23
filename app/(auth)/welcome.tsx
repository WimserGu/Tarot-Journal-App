import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { GlassPanel, MoonButton, MysticScreen, MysticText } from '@/components/mystic';
import { useAuth } from '@/features/auth/AuthProvider';
export default function WelcomeScreen() {
  const router = useRouter();
  const { mode, enterLocalDevelopment } = useAuth();
  const { t } = useTranslation();
  return (
    <MysticScreen maxWidth={640}>
      <MysticText variant="eyebrow">{t('common.appName')}</MysticText>
      <MysticText variant="display">{t('auth.welcome.headline')}</MysticText>
      <MysticText variant="caption">{t('auth.welcome.description')}</MysticText>
      <GlassPanel variant="elevated">
        {mode === 'local' ? (
          <>
            <MysticText variant="sectionTitle">{t('common.localDevelopmentMode')}</MysticText>
            <MysticText variant="caption">{t('common.localDataNotice')}</MysticText>
            <MoonButton
              label={t('auth.actions.enterLocal')}
              onPress={() => void enterLocalDevelopment()}
            />
          </>
        ) : (
          <>
            <MysticText variant="sectionTitle">{t('auth.welcome.privateSpace')}</MysticText>
            <MoonButton
              label={t('auth.actions.emailSignIn')}
              onPress={() => router.push('/(auth)/sign-in')}
            />
            <MoonButton
              label={t('auth.actions.createAccount')}
              onPress={() => router.push('/(auth)/sign-up')}
              variant="secondary"
            />
          </>
        )}
      </GlassPanel>
    </MysticScreen>
  );
}
