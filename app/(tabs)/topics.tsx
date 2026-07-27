import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  EmptyMysticState,
  GlassPanel,
  MoonButton,
  MysticHeader,
  MysticScreen,
  MysticText as Text,
} from '@/components/mystic';
import { TopicListCard } from '@/features/topics/components/TopicListCard';
import { getCurrentTimeZone } from '@/features/topics/topicPresentation';
import { useTopicList } from '@/features/topics/useTopics';
import { useAppTheme } from '@/theme/useAppTheme';

export default function TopicsScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const {
    data: topics,
    error_message: errorMessage,
    is_loading: isLoading,
    reload,
  } = useTopicList();
  const timeZone = getCurrentTimeZone();
  const { theme } = useAppTheme();

  return (
    <MysticScreen scroll maxWidth={960}>
      <MysticHeader
        eyebrow={t('topics.list.eyebrow')}
        title={t('topics.list.title')}
        subtitle={t('topics.list.subtitle')}
        action={<MoonButton label={t('topics.list.create')} onPress={() => router.push('/topics/new')} />}
      />

      {isLoading ? (
        <GlassPanel variant="subtle">
          <Text variant="muted">{t('topics.list.loading')}</Text>
        </GlassPanel>
      ) : null}

      {!isLoading && errorMessage ? (
        <EmptyMysticState
          title={t('topics.list.errorTitle')}
          description={errorMessage}
          actionLabel={t('topics.list.retry')}
          onAction={() => void reload()}
        />
      ) : null}

      {!isLoading && !errorMessage && topics.length === 0 ? (
        <EmptyMysticState
          title={t('topics.list.emptyTitle')}
          description={t('topics.list.emptyDescription')}
          actionLabel={t('topics.list.createFirst')}
          onAction={() => router.push('/topics/new')}
        />
      ) : null}

      {!isLoading && !errorMessage && topics.length > 0 ? (
        <View style={[styles.list, { gap: theme.spacing.md }]}>
          {topics.map((item) => (
            <TopicListCard
              item={item}
              key={item.topic.id}
              onPress={() => {
                router.push({
                  pathname: '/topics/[topicId]',
                  params: { topicId: item.topic.id },
                });
              }}
              timeZone={timeZone}
            />
          ))}
        </View>
      ) : null}
    </MysticScreen>
  );
}

const styles = StyleSheet.create({
  list: {},
});
