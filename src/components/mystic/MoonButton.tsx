import { ActivityIndicator, Pressable, type StyleProp, View, type ViewStyle } from 'react-native';

import { MysticText } from './MysticText';
import { useAppTheme } from '@/theme/useAppTheme';

export type MoonButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';

export function MoonButton({
  accessibilityLabel,
  disabled = false,
  label,
  loading = false,
  onPress,
  selected = false,
  style,
  variant = 'primary',
}: {
  accessibilityLabel?: string;
  disabled?: boolean;
  label: string;
  loading?: boolean;
  onPress(): void;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
  variant?: MoonButtonVariant;
}) {
  const { theme } = useAppTheme();
  const inactive = disabled || loading;
  const backgrounds = {
    primary: theme.colors.buttonPrimaryBackground,
    secondary: theme.colors.buttonSecondaryBackground,
    ghost: 'transparent',
    destructive: theme.colors.surfaceMuted,
  };
  const colors = {
    primary: theme.colors.buttonPrimaryText,
    secondary: theme.colors.buttonSecondaryText,
    ghost: theme.colors.accent,
    destructive: theme.colors.error,
  };
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading, selected }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        {
          alignItems: 'center',
          backgroundColor: inactive
            ? theme.colors.buttonDisabledBackground
            : selected
              ? theme.colors.cardSelected
              : backgrounds[variant],
          borderColor: selected ? theme.colors.accent : theme.colors.border,
          borderRadius: theme.radii.pill,
          borderWidth: theme.borders.hairline,
          justifyContent: 'center',
          minHeight: 46,
          minWidth: 46,
          opacity: inactive ? theme.opacity.disabled : pressed ? theme.opacity.pressed : 1,
          paddingHorizontal: theme.spacing.lg,
          paddingVertical: theme.spacing.sm,
          transform: [{ scale: pressed && !inactive ? theme.motion.pressedScale : 1 }],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors[variant]} />
      ) : (
        <View pointerEvents="none">
          <MysticText
            style={{
              color: inactive ? theme.colors.buttonDisabledText : colors[variant],
              fontWeight: '700',
            }}
          >
            {label}
          </MysticText>
        </View>
      )}
    </Pressable>
  );
}
