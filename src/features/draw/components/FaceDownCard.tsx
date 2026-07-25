import { DeckCardBack } from './CardArtwork';
import { useTranslation } from 'react-i18next';

export function FaceDownCard({
  label,
  size = 'river',
}: {
  label: string;
  size?: 'river' | 'table';
}) {
  const { t } = useTranslation();
  return (
    <DeckCardBack
      accessibilityLabel={t('draw.table.faceDownAccessibility', { label })}
      size={size}
    />
  );
}
