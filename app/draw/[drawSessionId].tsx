import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import {
  GlassPanel,
  MoonButton as Button,
  MysticHeader,
  MysticScreen as Screen,
  MysticText as Text,
} from '@/components/mystic';
import type { Reading } from '@/domain/types';
import { linkedReadingIsMissing } from '@/features/draw/drawSessionPresentation';
import type { DrawSession } from '@/features/draw/drawTypes';
import { drawSessionRepository } from '@/repositories/repositoryFactory';
import { tarotCards } from '@/domain/tarotCards';
import { CardArtwork } from '@/features/draw/components/CardArtwork';
import {
  reversalAccessibilityLabel,
  reversalStateLabel,
} from '@/features/draw/reversalPresentation';
import type { AppTheme } from '@/theme/types';
import { useAppTheme } from '@/theme/useAppTheme';
import { normalizeLanguage } from '@/i18n/languagePreference';
import {
  readingCopyCardName,
  readingCopyGenericCard,
  readingCopyGenericPosition,
  readingCopyPosition,
  readingCopySpreadName,
} from '@/features/draw/copyReadingPrompt';

function firstRouteParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function DrawSessionDetailScreen() {
  const router = useRouter();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const styles = useDrawDetailStyles();
  const params = useLocalSearchParams<{ drawSessionId?: string | string[] }>();
  const id = firstRouteParam(params.drawSessionId);
  const [session, setSession] = useState<DrawSession | null>(null);
  const [relatedReadings, setRelatedReadings] = useState<Reading[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const cardsById = new Map(tarotCards.map((card) => [card.id, card]));
  const load = useCallback(() => {
    if (!id) {
      setError(t('drawSessionDetail.missingId'));
      setLoading(false);
      return;
    }
    setLoading(true);
    void Promise.all([drawSessionRepository.get(id), drawSessionRepository.listRelatedReadings(id)])
      .then(([nextSession, readings]) => {
        setSession(nextSession);
        setRelatedReadings(readings);
        setError(null);
      })
      .catch(() => setError(t('drawSessionDetail.loadError')))
      .finally(() => setLoading(false));
  }, [id, t]);
  useEffect(() => {
    load();
    return drawSessionRepository.subscribe(load);
  }, [load]);
  if (loading)
    return (
      <Screen>
        <Text variant="muted">{t('drawSessionDetail.loading')}</Text>
      </Screen>
    );
  if (error || !session)
    return (
      <Screen>
        <Text>{error ?? t('drawSessionDetail.notFound')}</Text>
        <Button
          label={t('drawSessionDetail.back')}
          onPress={() => router.replace('/draw/history' as never)}
        />
      </Screen>
    );
  const missingLinkedReading = linkedReadingIsMissing(session, relatedReadings);
  const spreadName =
    session.configuration.customSpreadSnapshot?.name ??
    readingCopySpreadName(session.configuration.spreadId, language) ??
    t('drawSessionDetail.unnamedSpread');
  return (
    <Screen maxWidth={960} scroll>
      <MysticHeader
        eyebrow={t('drawSessionDetail.eyebrow')}
        onBack={() => router.back()}
        subtitle={t('drawSessionDetail.subtitle', {
          date: new Date(session.createdAt).toLocaleString(language),
          spread: spreadName,
          status: t(`drawHistory.status.${session.status}`),
        })}
        title={t('drawSessionDetail.title')}
      />
      <GlassPanel variant="subtle">
        <Text variant="subtitle">{t('drawSessionDetail.configuration')}</Text>
        <Text>
          {t('drawSessionDetail.configurationSummary', {
            count: session.configuration.cardCount,
            reversal: t(`draw.reversalOptions.${session.configuration.reversalMode}.label`),
          })}
        </Text>
      </GlassPanel>
      <View style={styles.section}>
        <Text variant="subtitle">{t('drawSessionDetail.originalCards')}</Text>
        {session.cards.map((card) => {
          const tarotCard = cardsById.get(card.tarotCardId);
          const cardName = tarotCard
            ? readingCopyCardName(tarotCard, language)
            : readingCopyGenericCard(card.positionIndex + 1, language);
          const positionName =
            readingCopyPosition(
              session.configuration.customSpreadSnapshot ? '' : card.spreadPositionId,
              card.positionSnapshot,
              null,
              language,
            ).name ?? readingCopyGenericPosition(card.positionIndex + 1, language);
          const orientation = reversalStateLabel(
            card.orientation,
            card.reversalVariant,
            language,
          );
          return (
            <GlassPanel key={card.id} style={styles.card}>
              <CardArtwork
                accessibilityLabel={`${cardName}, ${reversalAccessibilityLabel(
                  card.orientation,
                  card.reversalVariant,
                  language,
                )}`}
                cardId={card.tarotCardId}
                orientation={card.orientation}
                reversalVariant={card.reversalVariant}
                size="table"
              />
              <Text variant="subtitle">
                {positionName}
              </Text>
              <Text>{cardName}</Text>
              <Text>{orientation}</Text>
              <Text variant="muted">
                {t('drawSessionDetail.source', {
                  source: t(`drawSessionDetail.sources.${card.source}`),
                })}
              </Text>
              <Text variant="muted">
                {t('drawSessionDetail.created', {
                  date: new Date(session.createdAt).toLocaleString(language),
                })}
              </Text>
            </GlassPanel>
          );
        })}
      </View>
      {missingLinkedReading ? (
        <Text variant="muted">{t('drawSessionDetail.missingLinkedReading')}</Text>
      ) : null}
      <GlassPanel>
        <Text variant="subtitle">{t('drawSessionDetail.linkedReadings')}</Text>
        {relatedReadings.length === 0 ? (
          <Text variant="muted">{t('drawSessionDetail.noLinkedReading')}</Text>
        ) : (
          relatedReadings.map((reading) => (
            <Button
              key={reading.id}
              label={t('drawSessionDetail.openReading', {
                date: new Date(reading.reading_at).toLocaleDateString(language),
              })}
              onPress={() =>
                router.push({
                  pathname: '/readings/[readingId]',
                  params: { readingId: reading.id },
                })
              }
              variant="secondary"
            />
          ))
        )}
        <Button
          label={t(
            relatedReadings.length > 0
              ? 'drawSessionDetail.createAnotherReading'
              : 'drawSessionDetail.createReading',
          )}
          onPress={() =>
            router.push({ pathname: '/readings/new', params: { drawSessionId: session.id } })
          }
        />
      </GlassPanel>
    </Screen>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: {
      alignItems: 'center',
      gap: theme.spacing.xs,
      minWidth: 220,
    },
    section: { gap: theme.spacing.md },
  });
}

function useDrawDetailStyles() {
  const { theme } = useAppTheme();
  return createStyles(theme);
}
