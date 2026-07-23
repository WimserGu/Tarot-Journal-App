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
import { getAuthValidationMessage, signUpSchema } from '@/features/auth/authValidation';
export default function SignUpScreen() {
  const router = useRouter();
  const { signUp } = useAuth();
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (busy) return;
    const parsed = signUpSchema.safeParse({ email, password, confirmPassword });
    if (!parsed.success) {
      setError(getAuthValidationMessage(parsed.error.issues[0]?.message, 'auth.validation.checkInput'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await signUp(
        parsed.data.email,
        parsed.data.password,
        Linking.createURL('/(auth)/sign-in'),
      );
      if (result.requiresEmailVerification)
        router.replace({ pathname: '/(auth)/verify-email', params: { email: parsed.data.email } });
    } catch (e) {
      setError(e instanceof AuthError ? e.message : t('auth.signUp.failure'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <MysticScreen maxWidth={560} scroll>
      <MysticHeader
        onBack={() => router.back()}
        subtitle={t('auth.signUp.subtitle')}
        title={t('auth.signUp.title')}
      />
      <GlassPanel variant="elevated">
        <AuthField
          label={t('auth.fields.email')}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <AuthField
          label={t('auth.fields.passwordMinimum')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />
        <AuthField
          label={t('auth.fields.confirmPassword')}
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
          onSubmitEditing={() => void submit()}
        />
        {error ? (
          <MysticText accessibilityLiveRegion="polite" variant="caption">
            {error}
          </MysticText>
        ) : null}
        <MoonButton label={t('auth.actions.register')} loading={busy} onPress={() => void submit()} />
        <MoonButton
          label={t('auth.actions.backToSignIn')}
          onPress={() => router.replace('/(auth)/sign-in')}
          variant="ghost"
        />
      </GlassPanel>
    </MysticScreen>
  );
}
