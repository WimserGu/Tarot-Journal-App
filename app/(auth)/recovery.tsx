import { useEffect, useState } from 'react';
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
import { getAuthValidationMessage, updatePasswordSchema } from '@/features/auth/authValidation';
export default function RecoveryScreen() {
  const router = useRouter();
  const { recoverSessionFromUrl, updatePassword } = useAuth();
  const { t } = useTranslation();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    void Linking.getInitialURL()
      .then(async (url) => {
        if (!url) throw new AuthError('expired_recovery_link');
        await recoverSessionFromUrl(url);
        if (active) setReady(true);
      })
      .catch(() => {
        if (active) setError(t('auth.errors.expiredRecoveryLink'));
      });
    return () => {
      active = false;
    };
  }, [recoverSessionFromUrl, t]);
  const submit = async () => {
    if (busy) return;
    const parsed = updatePasswordSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      setError(
        getAuthValidationMessage(parsed.error.issues[0]?.message, 'auth.validation.checkPassword'),
      );
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await updatePassword(parsed.data.password);
      router.replace('/');
    } catch (e) {
      setError(e instanceof AuthError ? e.message : t('auth.errors.unknown'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <MysticScreen maxWidth={560}>
      <MysticHeader title={t('auth.recovery.title')} />
      <GlassPanel variant="elevated">
        {!ready && !error ? (
          <MysticText accessibilityRole="progressbar">{t('auth.recovery.checking')}</MysticText>
        ) : null}
        {error ? <MysticText accessibilityLiveRegion="polite">{error}</MysticText> : null}
        {ready ? (
          <>
            <AuthField
              label={t('auth.fields.newPassword')}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
            <AuthField
              label={t('auth.fields.confirmNewPassword')}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              onSubmitEditing={() => void submit()}
            />
            <MoonButton
              label={t('auth.actions.updatePassword')}
              loading={busy}
              onPress={() => void submit()}
            />
          </>
        ) : (
          <MoonButton
            label={t('auth.actions.requestAgain')}
            onPress={() => router.replace('/(auth)/forgot-password')}
          />
        )}
      </GlassPanel>
    </MysticScreen>
  );
}
