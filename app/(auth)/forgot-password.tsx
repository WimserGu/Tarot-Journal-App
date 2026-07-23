import { useState } from 'react';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  GlassPanel,
  MoonButton,
  MysticHeader,
  MysticScreen,
  MysticText,
} from '@/components/mystic';
import { AuthField } from '@/features/auth/AuthField';
import { useAuth } from '@/features/auth/AuthProvider';
import { AuthError } from '@/features/auth/authErrors';
import { emailSchema, getAuthValidationMessage } from '@/features/auth/authValidation';
export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { sendPasswordRecovery } = useAuth();
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (busy) return;
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setMessage(
        getAuthValidationMessage(parsed.error.issues[0]?.message, 'auth.validation.invalidEmail'),
      );
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await sendPasswordRecovery(parsed.data, Linking.createURL('/recovery'));
      setMessage(t('auth.forgotPassword.privacyMessage'));
    } catch (e) {
      setMessage(
        e instanceof AuthError && e.code === 'network'
          ? e.message
          : t('auth.forgotPassword.privacyMessage'),
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <MysticScreen maxWidth={560}>
      <MysticHeader
        onBack={() => router.back()}
        subtitle={t('auth.forgotPassword.subtitle')}
        title={t('auth.forgotPassword.title')}
      />
      <GlassPanel variant="elevated">
        <AuthField
          autoCapitalize="none"
          keyboardType="email-address"
          label={t('auth.fields.email')}
          onChangeText={setEmail}
          onSubmitEditing={() => void submit()}
          value={email}
        />
        {message ? (
          <MysticText accessibilityLiveRegion="polite" variant="caption">
            {message}
          </MysticText>
        ) : null}
        <MoonButton
          label={t('auth.actions.sendRecovery')}
          loading={busy}
          onPress={() => void submit()}
        />
        <MoonButton
          label={t('auth.actions.backToSignIn')}
          onPress={() => router.replace('/(auth)/sign-in')}
          variant="ghost"
        />
      </GlassPanel>
    </MysticScreen>
  );
}
