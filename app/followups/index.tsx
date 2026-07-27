import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import {
  EmptyMysticState,
  GlassPanel,
  MoonButton as Button,
  MysticHeader,
  MysticScreen as Screen,
  MysticText as Text,
} from '@/components/mystic';
import { FollowUpListCard } from '../../src/features/followups/components/FollowUpListCard';
import { useFollowUpList } from '../../src/features/followups/useFollowUps';
import { calculateOutcomeDistribution } from '../../src/features/followups/followUpStatistics';
import { followUpOutcomeLabel } from '../../src/features/followups/followUpPresentation';
import type { FollowUpStatus } from '../../src/domain/types';
import { useAppTheme } from '@/theme/useAppTheme';
import { normalizeLanguage } from '@/i18n/languagePreference';

export default function FollowUpListScreen() {
  const router = useRouter();
  const { theme } = useAppTheme();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const [status, setStatus] = useState<FollowUpStatus | undefined>();
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const { items: allItems, loading, error, reload } = useFollowUpList({});
  const items = status ? allItems.filter((item) => item.followUp.status === status) : allItems;
  const distribution = calculateOutcomeDistribution(allItems.map((item) => item.followUp));
  return (
    <Screen maxWidth={900} scroll>
      <MysticHeader
        onBack={() => router.back()}
        subtitle={t('followUps.list.subtitle')}
        title={t('followUps.list.title')}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
        <Button
          label={t('followUps.list.all')}
          onPress={() => setStatus(undefined)}
          variant={status === undefined ? 'primary' : 'secondary'}
        />
        <Button
          label={t('followUps.list.pending')}
          onPress={() => setStatus('scheduled')}
          variant={status === 'scheduled' ? 'primary' : 'secondary'}
        />
        <Button
          label={t('followUps.list.completed')}
          onPress={() => setStatus('completed')}
          variant={status === 'completed' ? 'primary' : 'secondary'}
        />
      </View>
      <GlassPanel variant="subtle">
        <Text variant="subtitle">{t('followUps.list.distribution')}</Text>
        <Text variant="muted">
          {t('followUps.list.distributionDescription', {
            count: distribution.completedCount,
          })}
        </Text>
        {Object.values(distribution.items).map((entry) => (
          <View key={entry.outcome} style={{ gap: theme.spacing.xs }}>
            <Text>
              {followUpOutcomeLabel(entry.outcome, language)}: {entry.count} ·{' '}
              {(entry.ratio * 100).toFixed(0)}%
            </Text>
            {entry.followUpIds[0] ? (
              <Button
                label={t('followUps.list.viewSource')}
                onPress={() =>
                  router.push({
                    pathname: '/followups/[followUpId]',
                    params: { followUpId: entry.followUpIds[0]! },
                  })
                }
              />
            ) : null}
          </View>
        ))}
      </GlassPanel>
      {loading ? (
        <Text accessibilityRole="progressbar">{t('followUps.list.loading')}</Text>
      ) : null}
      {error ? (
        <>
          <Text accessibilityLiveRegion="polite">{error}</Text>
          <Button label={t('followUps.list.retry')} onPress={() => void reload()} />
        </>
      ) : null}
      {!loading && !error && items.length === 0 ? (
        <EmptyMysticState
          description={t('followUps.list.emptyDescription')}
          title={t('followUps.list.emptyTitle')}
        />
      ) : null}
      {items.map((item) => (
        <FollowUpListCard
          key={item.followUp.id}
          item={item}
          timezone={timezone}
          onOpen={() =>
            router.push({
              pathname: '/followups/[followUpId]',
              params: { followUpId: item.followUp.id },
            })
          }
          onReading={() =>
            router.push({
              pathname: '/readings/[readingId]',
              params: { readingId: item.followUp.readingId },
            })
          }
        />
      ))}
      <Button label={t('followUps.list.home')} onPress={() => router.replace('/')} variant="ghost" />
    </Screen>
  );
}
