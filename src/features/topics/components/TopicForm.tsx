import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, StyleSheet, Switch, TextInput, View } from 'react-native';

import { MoonButton as Button, MysticText as Text } from '@/components/mystic';
import { RECORD_TEXT_MAX_LENGTH } from '@/domain/recordText';
import { topicIconOptions } from '@/features/topics/topicConstants';
import {
  topicFormSchemaForLanguage,
  type TopicFormValues,
} from '@/features/topics/topicSchema';
import type { AppTheme } from '@/theme/types';
import { useAppTheme } from '@/theme/useAppTheme';
import { normalizeLanguage } from '@/i18n/languagePreference';

import { TopicIcon } from './TopicIcon';

type TopicFormProps = {
  initialValues: TopicFormValues;
  onSubmit: (values: TopicFormValues) => Promise<void>;
  submitError?: string | null;
  submitLabel: string;
};

export function TopicForm({ initialValues, onSubmit, submitError, submitLabel }: TopicFormProps) {
  const { theme } = useAppTheme();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const styles = useMemo(() => createStyles(theme), [theme]);
  const schema = useMemo(() => topicFormSchemaForLanguage(language), [language]);
  const {
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
  } = useForm<TopicFormValues>({
    defaultValues: initialValues,
    resolver: zodResolver(schema),
  });

  return (
    <View style={styles.form}>
      <View style={styles.field}>
        <Text variant="subtitle">{t('topics.form.name')}</Text>
        <Controller
          control={control}
          name="name"
          render={({ field: { onBlur, onChange, value } }) => (
            <TextInput
              accessibilityLabel={t('topics.form.name')}
              autoCapitalize="sentences"
              maxLength={120}
              onBlur={onBlur}
              onChangeText={onChange}
              placeholder={t('topics.form.namePlaceholder')}
              placeholderTextColor={theme.colors.textMuted}
              style={styles.input}
              value={value}
            />
          )}
        />
        {errors.name?.message ? <Text style={styles.errorText}>{errors.name.message}</Text> : null}
      </View>

      <View style={styles.field}>
        <Text variant="subtitle">{t('topics.form.description')}</Text>
        <Controller
          control={control}
          name="description"
          render={({ field: { onBlur, onChange, value } }) => (
            <TextInput
              accessibilityLabel={t('topics.form.descriptionAccessibility')}
              maxLength={RECORD_TEXT_MAX_LENGTH}
              multiline
              numberOfLines={4}
              onBlur={onBlur}
              onChangeText={onChange}
              placeholder={t('topics.form.descriptionPlaceholder')}
              placeholderTextColor={theme.colors.textMuted}
              style={[styles.input, styles.descriptionInput]}
              textAlignVertical="top"
              value={value}
            />
          )}
        />
        {errors.description?.message ? (
          <Text style={styles.errorText}>{errors.description.message}</Text>
        ) : null}
      </View>

      <View style={styles.field}>
        <Text variant="subtitle">{t('topics.form.icon')}</Text>
        <Controller
          control={control}
          name="icon"
          render={({ field: { onChange, value } }) => (
            <View style={styles.iconGrid}>
              {topicIconOptions.map((option) => {
                const isSelected = option.value === value;

                return (
                  <Pressable
                    accessibilityLabel={t('topics.form.selectIcon', {
                      icon: t(`topics.form.icons.${option.value}`),
                    })}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    key={option.value}
                    onPress={() => onChange(option.value)}
                    style={({ pressed }) => [
                      styles.iconOption,
                      isSelected ? styles.iconOptionSelected : null,
                      pressed ? styles.pressed : null,
                    ]}
                  >
                    <TopicIcon icon={option.value} />
                    <Text style={styles.iconLabel}>
                      {t(`topics.form.icons.${option.value}`)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        />
      </View>

      <Controller
        control={control}
        name="isPinned"
        render={({ field: { onChange, value } }) => (
          <View style={styles.switchRow}>
            <View style={styles.switchCopy}>
              <Text variant="subtitle">{t('topics.form.pinned')}</Text>
              <Text variant="muted">{t('topics.form.pinnedDescription')}</Text>
            </View>
            <Switch
              accessibilityLabel={t('topics.form.pinned')}
              onValueChange={onChange}
              thumbColor={theme.colors.moonlight}
              trackColor={{ false: theme.colors.divider, true: theme.colors.primary }}
              value={value}
            />
          </View>
        )}
      />

      {submitError ? <Text style={styles.errorText}>{submitError}</Text> : null}
      <Button
        disabled={isSubmitting}
        label={isSubmitting ? t('topics.form.saving') : submitLabel}
        onPress={handleSubmit(onSubmit)}
      />
    </View>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    descriptionInput: {
      minHeight: 120,
    },
    errorText: {
      color: theme.colors.danger,
    },
    field: {
      backgroundColor: theme.colors.glassSubtle,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.lg,
      borderWidth: theme.borders.hairline,
      gap: theme.spacing.sm,
      padding: theme.spacing.lg,
    },
    form: {
      gap: theme.spacing.lg,
    },
    iconGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    iconLabel: {
      fontSize: theme.typography.caption,
      lineHeight: 16,
    },
    iconOption: {
      alignItems: 'center',
      backgroundColor: theme.colors.glass,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.md,
      borderWidth: 1,
      flexBasis: 92,
      gap: theme.spacing.xs,
      minHeight: 72,
      justifyContent: 'center',
      padding: theme.spacing.sm,
    },
    iconOptionSelected: {
      backgroundColor: theme.colors.glassElevated,
      borderColor: theme.colors.primarySoft,
    },
    input: {
      backgroundColor: theme.colors.glass,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.md,
      borderWidth: 1,
      color: theme.colors.textPrimary,
      fontSize: theme.typography.body,
      lineHeight: 24,
      minHeight: 48,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },
    pressed: {
      opacity: theme.opacity.pressed,
    },
    switchCopy: {
      flex: 1,
      flexShrink: 1,
      gap: theme.spacing.xs,
    },
    switchRow: {
      alignItems: 'center',
      backgroundColor: theme.colors.glassSubtle,
      borderBottomColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.glassBorder,
      borderTopWidth: 1,
      borderBottomWidth: 1,
      flexDirection: 'row',
      gap: theme.spacing.md,
      padding: theme.spacing.lg,
    },
  });
}
