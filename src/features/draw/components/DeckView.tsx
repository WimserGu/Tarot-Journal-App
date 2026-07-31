import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { useAppTheme } from '@/theme/useAppTheme';

export function DeckView({ remaining }: { remaining: number }) {
  const { theme } = useAppTheme();

  return (
    <View
      accessibilityLabel={`牌堆，剩余 ${remaining} 张`}
      style={[
        styles.deck,
        {
          backgroundColor: theme.colors.card,
          borderColor: theme.colors.borderStrong,
          borderRadius: theme.radii.md,
          marginVertical: theme.spacing.lg,
        },
      ]}
    >
      <Text style={[styles.pattern, { color: theme.colors.accent }]}>✦</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  deck: {
    alignItems: 'center',
    alignSelf: 'center',
    borderWidth: 2,
    height: 150,
    justifyContent: 'center',
    width: 96,
  },
  pattern: { fontSize: 28 },
});
