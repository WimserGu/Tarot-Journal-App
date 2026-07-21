import { useLocalSearchParams, useRouter } from 'expo-router';

import { MoonButton, MysticHeader, MysticScreen, MysticText } from '@/components/mystic';
import { useTopicDetail } from '@/features/topics/useTopics';

function firstRouteParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function NewQuestionPlaceholderScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ topicId?: string | string[] }>();
  const topicId = firstRouteParam(params.topicId);
  const { data: detail } = useTopicDetail(topicId);

  return (
    <MysticScreen maxWidth={760} scroll>
      <MysticHeader eyebrow="固定问题占位页" title="新增固定问题" />
      {detail ? <MysticText>所属议题：{detail.topic.title}</MysticText> : null}
      <MysticText variant="muted">完整的固定问题表单将在后续任务实现。</MysticText>
      <MoonButton label="返回" onPress={() => router.back()} variant="secondary" />
    </MysticScreen>
  );
}
