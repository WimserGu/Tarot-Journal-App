import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, TextInput, View } from 'react-native';

import { MoonButton, MysticText } from '@/components/mystic';
import { RECORD_TEXT_MAX_LENGTH } from '@/domain/recordText';
import type { AppTheme } from '@/theme/types';
import { useAppTheme } from '@/theme/useAppTheme';

export function ReadingCardInterpretationEditor({
  interpretation,
  onSave,
}: {
  interpretation: string | null;
  onSave(value: string): Promise<string | null>;
}) {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const styles = createStyles(theme);
  const [draft, setDraft] = useState(interpretation ?? '');
  const [savedValue, setSavedValue] = useState(interpretation ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(interpretation ?? '');
    setSavedValue(interpretation ?? '');
    setError(null);
  }, [interpretation]);

  const changed = draft.trim() !== savedValue;
  const save = async () => {
    if (!changed || saving) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const updated = await onSave(draft);
      const normalized = updated ?? '';
      setDraft(normalized);
      setSavedValue(normalized);
      setSaved(true);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t('readingDetail.errors.save'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <MysticText style={styles.label} variant="caption">
          {t('readingDetail.cardEditor.title')}
        </MysticText>
        <MysticText variant="muted">
          {draft.length}/{RECORD_TEXT_MAX_LENGTH}
        </MysticText>
      </View>
      <TextInput
        accessibilityLabel={t('readingDetail.cardEditor.accessibilityLabel')}
        maxLength={RECORD_TEXT_MAX_LENGTH}
        multiline
        onChangeText={(value) => {
          setDraft(value);
          setError(null);
          setSaved(false);
        }}
        placeholder={t('readingDetail.cardEditor.placeholder')}
        placeholderTextColor={theme.colors.textMuted}
        style={styles.input}
        textAlignVertical="top"
        value={draft}
      />
      <View style={styles.actions}>
        <View style={styles.feedback}>
          {error ? (
            <MysticText style={styles.error} variant="caption">
              {error}
            </MysticText>
          ) : saved ? (
            <MysticText style={styles.success} variant="caption">
              {t('readingDetail.cardEditor.saved')}
            </MysticText>
          ) : null}
        </View>
        <MoonButton
          disabled={!changed}
          label={t('readingDetail.cardEditor.save')}
          loading={saving}
          onPress={() => void save()}
          style={styles.button}
        />
      </View>
    </View>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    actions: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    button: {
      minHeight: 38,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
    },
    container: {
      borderTopColor: theme.colors.divider,
      borderTopWidth: theme.borders.hairline,
      gap: theme.spacing.xs,
      paddingTop: theme.spacing.md,
    },
    error: {
      color: theme.colors.danger,
    },
    feedback: {
      flex: 1,
    },
    header: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    input: {
      backgroundColor: theme.colors.glassSubtle,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.md,
      borderWidth: theme.borders.hairline,
      color: theme.colors.textPrimary,
      fontSize: theme.typography.body,
      lineHeight: 22,
      minHeight: 92,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.sm,
    },
    label: {
      color: theme.colors.primarySoft,
    },
    success: {
      color: theme.colors.success,
    },
  });
}
