import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useAppTheme } from '@/theme/useAppTheme';

type FloatingActionButtonProps = {
  onPress: () => void;
};

export function FloatingActionButton({ onPress }: FloatingActionButtonProps) {
  const { t } = useTranslation();
  const { theme } = useAppTheme();
  return (
    <Pressable
      accessibilityLabel={t('topics.detail.newReading')}
      accessibilityRole="button"
      hitSlop={theme.spacing.sm}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: theme.colors.buttonPrimaryBackground,
          borderRadius: theme.radii.md,
        },
        pressed ? styles.pressed : null,
      ]}
    >
      <Ionicons color={theme.colors.buttonPrimaryText} name="add" size={28} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    height: 56,
    justifyContent: 'center',
    width: 56,
  },
  pressed: {
    opacity: 0.85,
  },
});
