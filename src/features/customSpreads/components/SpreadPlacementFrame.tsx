import { StyleSheet, View } from 'react-native';

import { MysticText } from '@/components/mystic';
import { useAppTheme } from '@/theme/useAppTheme';

export function SpreadPlacementFrame({
  active = false,
  index,
  title,
}: {
  active?: boolean;
  index: number;
  title: string;
}) {
  const { theme } = useAppTheme();
  return (
    <View
      style={[
        styles.frame,
        {
          backgroundColor: active ? theme.colors.glassElevated : theme.colors.glassSubtle,
          borderColor: active ? theme.colors.primarySoft : theme.colors.glassBorder,
          borderRadius: theme.radii.md,
        },
      ]}
    >
      <View style={[styles.badge, { backgroundColor: theme.colors.backgroundDeep }]}>
        <MysticText variant="caption">{index}</MysticText>
      </View>
      <MysticText numberOfLines={1} style={styles.title} variant="caption">
        {title}
      </MysticText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', borderRadius: 14, height: 28, justifyContent: 'center', width: 28 },
  frame: {
    alignItems: 'center', borderStyle: 'dashed', borderWidth: 1.5, flex: 1,
    gap: 8, justifyContent: 'center', padding: 8,
  },
  title: { textAlign: 'center', width: '100%' },
});
