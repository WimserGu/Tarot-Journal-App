import { MysticText as Text } from '@/components/mystic';
import { useAppTheme } from '@/theme/useAppTheme';
import { useTranslation } from 'react-i18next';
export function RevealProgress({
  revealed,
  total,
  inverted = false,
}: {
  revealed: number;
  total: number;
  inverted?: boolean;
}) {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  return (
    <Text
      accessibilityLiveRegion="polite"
      style={{ color: inverted ? theme.colors.textSecondary : theme.colors.textPrimary }}
      variant="caption"
    >
      {t('draw.table.revealedProgress', { revealed, total })}
    </Text>
  );
}
