import { Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  GlassPanel,
  MoonButton as Button,
  MysticHeader,
  MysticScreen as Screen,
  MysticText as Text,
} from '@/components/mystic';
import { rwsArtworkManifest } from '@/features/tarot/artwork/defaultTarotArtwork';
import { useAuth } from '@/features/auth/AuthProvider';
import { getRouteAccess } from '@/features/auth/routeAccess';

export default function TarotArtworkAboutScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { status, onboardingCompleted } = useAuth();
  const access = getRouteAccess(status, onboardingCompleted);
  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace(
      (access.privateData
        ? '/settings'
        : access.onboarding
          ? '/onboarding'
          : '/welcome') as never,
    );
  };
  return (
    <Screen maxWidth={820} scroll>
      <MysticHeader
        eyebrow={t('artwork.eyebrow')}
        onBack={goBack}
        subtitle={t('artwork.subtitle')}
        title="Rider–Waite–Smith Tarot"
      />
      <GlassPanel variant="elevated">
        <Text variant="subtitle">Pamela Colman Smith</Text>
        <Text>{t('artwork.artistDescription')}</Text>
        <Text variant="muted">
          {t('artwork.version', { version: rwsArtworkManifest.assetVersion })}
        </Text>
      </GlassPanel>
      <GlassPanel>
        <Text variant="subtitle">{t('artwork.source')}</Text>
        <Text>{rwsArtworkManifest.sourceName}</Text>
        <Text variant="muted">{rwsArtworkManifest.licenseLabel}</Text>
        <Text variant="muted">{t('artwork.rightsNotice')}</Text>
        <Button
          label={t('artwork.openSource')}
          onPress={() => void Linking.openURL(rwsArtworkManifest.sourceUrl)}
        />
      </GlassPanel>
      <GlassPanel variant="subtle">
        <Text variant="subtitle">{t('artwork.cardBack')}</Text>
        <Text>{rwsArtworkManifest.cardBackSource}</Text>
        <Text variant="muted">{t('artwork.cardBackNotice')}</Text>
      </GlassPanel>
    </Screen>
  );
}
