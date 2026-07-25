import { Modal, Pressable, StyleSheet, TextInput } from 'react-native';
import { useTranslation } from 'react-i18next';
import { GlassPanel, MoonButton as Button, MysticText as Text } from '@/components/mystic';
import { RECORD_TEXT_MAX_LENGTH } from '@/domain/recordText';
import { useAppTheme } from '@/theme/useAppTheme';
import type { CardOrientation, ReversalVariant } from '@/domain/types';
import { normalizeLanguage } from '@/i18n/languagePreference';
import {
  reversalAccessibilityLabel,
  reversalStateLabel,
} from '@/features/draw/reversalPresentation';
import { CardArtwork } from './CardArtwork';
export function FocusCardModal({
  visible,
  title,
  cardId,
  name,
  secondaryName,
  orientation,
  reversalVariant,
  note,
  onNoteChange,
  onDismiss,
}: {
  visible: boolean;
  title: string;
  cardId: number;
  name: string;
  secondaryName?: string;
  orientation: CardOrientation;
  reversalVariant: ReversalVariant;
  note: string;
  onNoteChange: (value: string) => void;
  onDismiss: () => void;
}) {
  const { theme } = useAppTheme();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  return (
    <Modal transparent visible={visible} onRequestClose={onDismiss}>
      <Pressable
        style={[
          styles.backdrop,
          { backgroundColor: theme.colors.overlay, padding: theme.spacing.lg },
        ]}
        onPress={onDismiss}
      >
        <Pressable style={styles.card} onPress={() => undefined}>
          <GlassPanel variant="elevated">
            <Text variant="subtitle">{title}</Text>
            <CardArtwork
              accessibilityLabel={`${name}, ${reversalAccessibilityLabel(orientation, reversalVariant, language)}`}
              cardId={cardId}
              orientation={orientation}
              reversalVariant={reversalVariant}
              size="focus"
            />
            <Text variant="title">{name}</Text>
            {secondaryName ? <Text variant="muted">{secondaryName}</Text> : null}
            <Text>{reversalStateLabel(orientation, reversalVariant, language)}</Text>
            <TextInput
              accessibilityLabel={t('draw.focus.noteLabel')}
              maxLength={RECORD_TEXT_MAX_LENGTH}
              value={note}
              onChangeText={onNoteChange}
              multiline
              placeholder={t('draw.focus.notePlaceholder')}
              placeholderTextColor={theme.colors.textMuted}
              style={[
                styles.input,
                {
                  backgroundColor: theme.colors.glassSubtle,
                  borderColor: theme.colors.glassBorder,
                  borderRadius: theme.radii.md,
                  color: theme.colors.textPrimary,
                  padding: theme.spacing.sm,
                },
              ]}
            />
            <Button label={t('draw.focus.close')} onPress={onDismiss} />
          </GlassPanel>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
const styles = StyleSheet.create({
  backdrop: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  card: {
    alignItems: 'center',
    maxWidth: 420,
    width: '100%',
  },
  input: { borderWidth: 1, minHeight: 90, width: '100%' },
});
