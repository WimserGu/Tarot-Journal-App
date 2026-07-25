import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MysticText as Text } from '@/components/mystic';
import { useAppTheme } from '@/theme/useAppTheme';
export function DrawToolbar({
  disabled,
  canCopy,
  onCopy,
  onAICopy,
}: {
  disabled: boolean;
  canCopy: boolean;
  onCopy: () => void;
  onAICopy: () => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.toolbar}>
      <ToolbarButton
        icon="copy-outline"
        label={t('copyReading.actions.copy')}
        disabled={!canCopy || disabled}
        onPress={onCopy}
      />
      <ToolbarButton
        icon="document-text-outline"
        label={t('copyReading.actions.aiCopy')}
        disabled={!canCopy || disabled}
        onPress={onAICopy}
      />
    </View>
  );
}

function ToolbarButton({
  label,
  icon,
  disabled,
  onPress,
}: {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  disabled: boolean;
  onPress: () => void;
}) {
  const { theme } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: pressed ? theme.colors.glassElevated : theme.colors.glass,
          borderColor: theme.colors.glassBorder,
          borderRadius: theme.radii.pill,
          opacity: disabled ? theme.opacity.disabled : 1,
          paddingHorizontal: theme.spacing.md,
        },
      ]}
    >
      <View style={styles.buttonContent}>
        {icon ? <Ionicons color={theme.colors.textPrimary} name={icon} size={15} /> : null}
        <Text variant="caption" style={{ color: theme.colors.textPrimary, fontWeight: '700' }}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 40,
    paddingVertical: 4,
  },
  buttonContent: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 5,
  },
  toolbar: {
    backgroundColor: 'transparent',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
});
