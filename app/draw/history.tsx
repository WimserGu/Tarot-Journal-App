import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useRouter } from 'expo-router';

import {
  EmptyMysticState,
  GlassPanel,
  MoonButton as Button,
  MysticHeader,
  MysticScreen as Screen,
  MysticText as Text,
} from '@/components/mystic';
import type { DrawSession } from '@/features/draw/drawTypes';
import {
  filterAndSortDrawSessions,
  type DrawHistorySort,
  type DrawHistoryStatusFilter,
} from '@/features/draw/drawSessionPresentation';
import { drawSessionRepository } from '@/repositories/repositoryFactory';
import { drawRouteForSession } from '@/features/draw/drawModeRoutes';
import { useAppTheme } from '@/theme/useAppTheme';
import { normalizeLanguage } from '@/i18n/languagePreference';
import { readingCopySpreadName } from '@/features/draw/copyReadingPrompt';

export default function DrawHistoryScreen() {
  const router = useRouter();
  const { theme } = useAppTheme();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const [sessions, setSessions] = useState<DrawSession[]>([]);
  const [filter, setFilter] = useState<DrawHistoryStatusFilter>('all');
  const [sort, setSort] = useState<DrawHistorySort>('newest');
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    void drawSessionRepository
      .list()
      .then(setSessions)
      .catch(() => setError(t('drawHistory.loadError')));
  }, [t]);
  useEffect(() => {
    load();
    return drawSessionRepository.subscribe(load);
  }, [load]);
  const visibleSessions = filterAndSortDrawSessions(sessions, filter, sort);
  return (
    <Screen maxWidth={900} scroll>
      <MysticHeader
        eyebrow={t('drawHistory.eyebrow')}
        onBack={() => router.back()}
        subtitle={t('drawHistory.subtitle')}
        title={t('drawHistory.title')}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
        <Button
          label={t(`drawHistory.sort.${sort}`)}
          onPress={() => setSort((current) => (current === 'newest' ? 'oldest' : 'newest'))}
          variant="secondary"
        />
        {(['all', 'draft', 'saved'] as const).map((status) => (
          <Button
            key={status}
            label={t(`drawHistory.filters.${status}`)}
            onPress={() => setFilter(status)}
            variant={filter === status ? 'primary' : 'secondary'}
          />
        ))}
      </View>
      {error ? <Text accessibilityLiveRegion="polite">{error}</Text> : null}
      {visibleSessions.length === 0 ? (
        <EmptyMysticState
          description={t('drawHistory.emptyDescription')}
          title={t('drawHistory.emptyTitle')}
        />
      ) : null}
      {visibleSessions.map((session) => (
        <GlassPanel key={session.id}>
          <Text variant="subtitle">
            {session.configuration.customSpreadSnapshot?.name ??
              readingCopySpreadName(session.configuration.spreadId, language) ??
              t('drawHistory.unnamedSpread')}
          </Text>
          <Text variant="muted">
            {t('drawHistory.summary', {
              date: new Date(session.createdAt).toLocaleString(language),
              count: session.cards.length,
              status: t(`drawHistory.status.${session.status}`),
            })}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
            <Button
              label={t('drawHistory.open')}
              onPress={() => router.push(`/draw/${session.id}` as never)}
            />
            {session.status === 'draft' ? (
              <>
                <Button
                  label={t('drawHistory.continueDraft')}
                  onPress={() => router.replace(drawRouteForSession(session))}
                  variant="secondary"
                />
                <Button
                  label={t('drawHistory.deleteDraft')}
                  onPress={() =>
                    void drawSessionRepository
                      .delete(session.id)
                      .catch(() => setError(t('drawHistory.deleteError')))
                  }
                  variant="destructive"
                />
              </>
            ) : null}
          </View>
        </GlassPanel>
      ))}
    </Screen>
  );
}
