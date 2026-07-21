import { useRouter } from 'expo-router';

import { MoonButton, MysticHeader, MysticScreen, MysticText } from '@/components/mystic';

export default function CustomSpreadRoute() {
  const router = useRouter();
  return (
    <MysticScreen maxWidth={760}>
      <MysticHeader eyebrow="自定义牌阵" title="即将开放" />
      <MysticText variant="muted">
        当前项目只有内置 Open Spread
        的底层能力，尚未实现可保存的位置结构编辑器，因此这里不会伪装成完整自定义牌阵。
      </MysticText>
      <MoonButton
        label="返回抽牌方式"
        onPress={() => router.replace('/draw')}
        variant="secondary"
      />
    </MysticScreen>
  );
}
