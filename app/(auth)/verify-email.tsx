import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  GlassPanel,
  MoonButton,
  MysticHeader,
  MysticScreen,
  MysticText,
} from '@/components/mystic';
export default function VerifyEmailScreen() {
  const router = useRouter();
  const { email } = useLocalSearchParams<{ email?: string }>();
  const { t } = useTranslation();
  return (
    <MysticScreen maxWidth={560}>
      <MysticHeader title={t('auth.verifyEmail.title')} />
      <GlassPanel variant="elevated">
        <MysticText>{t('auth.verifyEmail.body')}</MysticText>
        {email ? <MysticText variant="caption">{t('auth.verifyEmail.sent')}</MysticText> : null}
        <MoonButton
          label={t('auth.actions.backToSignIn')}
          onPress={() => router.replace('/(auth)/sign-in')}
        />
      </GlassPanel>
    </MysticScreen>
  );
}
