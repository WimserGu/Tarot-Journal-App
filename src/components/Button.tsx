import { Pressable, StyleSheet } from 'react-native';

import { Text } from '@/components/Text';
import { useAppTheme } from '@/theme/useAppTheme';

type ButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
};

export function Button({ label, onPress, disabled = false }: ButtonProps) {
  const { theme } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: disabled
            ? theme.colors.buttonDisabledBackground
            : theme.colors.buttonPrimaryBackground,
          borderRadius: theme.radii.md,
          paddingHorizontal: theme.spacing.lg,
          paddingVertical: theme.spacing.sm,
        },
        pressed && !disabled ? styles.pressed : null,
      ]}
    >
      <Text
        style={[
          styles.label,
          { color: disabled ? theme.colors.buttonDisabledText : theme.colors.buttonPrimaryText },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    justifyContent: 'center',
    minHeight: 44,
  },
  label: {
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.86,
  },
});
