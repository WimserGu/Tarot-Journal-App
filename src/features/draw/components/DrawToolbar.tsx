import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MysticText as Text } from '@/components/mystic';
import { useAppTheme } from '@/theme/useAppTheme';
export function DrawToolbar({
  disabled,
  canCopy,
  canRevealAll,
  onCopy,
  onAICopy,
  onRevealAll,
}: {
  disabled: boolean;
  canCopy: boolean;
  canRevealAll?: boolean;
  onCopy: () => void;
  onAICopy: () => void;
  onRevealAll?: () => void;
}) {
  const { t } = useTranslation();
  const fillRow = Boolean(onRevealAll);
  return (
    <View style={styles.toolbar}>
      {onRevealAll ? (
        <ToolbarButton
          fillRow={fillRow}
          icon="eye-outline"
          label={t('draw.table.revealAll')}
          disabled={!canRevealAll || disabled}
          onPress={onRevealAll}
        />
      ) : null}
      <ToolbarButton
        fillRow={fillRow}
        icon="copy-outline"
        label={t('copyReading.actions.copy')}
        disabled={!canCopy || disabled}
        onPress={onCopy}
      />
      <ToolbarButton
        fillRow={fillRow}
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
  fillRow,
  onPress,
}: {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  disabled: boolean;
  fillRow: boolean;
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
        fillRow && styles.buttonFill,
        {
          backgroundColor: pressed ? theme.colors.glassElevated : theme.colors.glass,
          borderColor: theme.colors.glassBorder,
          borderRadius: theme.radii.pill,
          opacity: disabled ? theme.opacity.disabled : 1,
          paddingHorizontal: fillRow ? theme.spacing.xs : theme.spacing.md,
        },
      ]}
    >
      <View style={styles.buttonContent}>
        {icon ? <Ionicons color={theme.colors.textPrimary} name={icon} size={14} /> : null}
        <Text
          adjustsFontSizeToFit
          minimumFontScale={0.85}
          numberOfLines={1}
          variant="caption"
          style={[styles.buttonLabel, { color: theme.colors.textPrimary }]}
        >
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
    minHeight: 36,
    paddingVertical: 3,
  },
  buttonFill: {
    flexBasis: 0,
    flex: 1,
    minWidth: 0,
  },
  buttonContent: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 4,
    justifyContent: 'center',
    minWidth: 0,
  },
  buttonLabel: {
    flexShrink: 1,
    fontSize: 14,
    fontStyle: 'normal',
    fontWeight: '700',
    lineHeight: 18,
  },
  toolbar: {
    backgroundColor: 'transparent',
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
});
