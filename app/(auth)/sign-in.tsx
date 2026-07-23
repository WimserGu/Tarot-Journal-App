import { useState } from 'react';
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
import { getAuthValidationMessage, signInSchema } from '@/features/auth/authValidation';
export default function SignInScreen() {
  const router = useRouter();
  const { signIn } = useAuth();
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (busy) return;
    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(getAuthValidationMessage(parsed.error.issues[0]?.message, 'auth.validation.checkInput'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await signIn(parsed.data.email, parsed.data.password);
    } catch (e) {
      setError(e instanceof AuthError ? e.message : t('auth.signIn.failure'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <MysticScreen maxWidth={560} scroll>
      <MysticHeader
        eyebrow={t('auth.signIn.eyebrow')}
        onBack={() => router.back()}
        subtitle={t('auth.signIn.subtitle')}
        title={t('auth.signIn.title')}
      />
      <GlassPanel variant="elevated">
        <AuthField
          label={t('auth.fields.email')}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
        />
        <AuthField
          label={t('auth.fields.password')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          onSubmitEditing={() => void submit()}
        />
        {error ? (
          <MysticText accessibilityLiveRegion="polite" variant="caption">
            {error}
          </MysticText>
        ) : null}
        <MoonButton label={t('auth.actions.signIn')} loading={busy} onPress={() => void submit()} />
        <MoonButton
          label={t('auth.actions.forgotPassword')}
          onPress={() => router.push('/(auth)/forgot-password')}
          variant="ghost"
        />
        <MoonButton
          label={t('auth.actions.createAccount')}
          onPress={() => router.push('/(auth)/sign-up')}
          variant="secondary"
        />
      </GlassPanel>
    </MysticScreen>
  );
}
