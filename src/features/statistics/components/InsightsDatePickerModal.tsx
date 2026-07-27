import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { MoonButton, MysticText as Text } from '@/components/mystic';
import {
  calendarMonthGrid,
  calendarMonthTitle,
  formatLocalCalendarDate,
  parseLocalCalendarDate,
  shiftCalendarMonth,
  startOfCalendarMonth,
} from '@/features/statistics/calendarDate';
import type { AppTheme } from '@/theme/types';
import { useAppTheme } from '@/theme/useAppTheme';
import { normalizeLanguage } from '@/i18n/languagePreference';

export function InsightsDatePickerModal({
  label,
  onClose,
  onSelect,
  value,
  visible,
}: {
  label: string;
  onClose(): void;
  onSelect(value: string | undefined): void;
  value?: string;
  visible: boolean;
}) {
  const { theme } = useAppTheme();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const styles = useMemo(() => createStyles(theme), [theme]);
  const selectedDate = useMemo(() => parseLocalCalendarDate(value), [value]);
  const [visibleMonth, setVisibleMonth] = useState(() =>
    startOfCalendarMonth(selectedDate ?? new Date()),
  );

  useEffect(() => {
    if (visible) setVisibleMonth(startOfCalendarMonth(selectedDate ?? new Date()));
  }, [selectedDate, visible]);

  const days = calendarMonthGrid(visibleMonth);
  const today = formatLocalCalendarDate(new Date());
  const choose = (date: string | undefined) => {
    onSelect(date);
    onClose();
  };

  return (
    <Modal
      animationType="fade"
      onRequestClose={onClose}
      presentationStyle="overFullScreen"
      transparent
      visible={visible}
    >
      <View style={styles.backdrop}>
        <Pressable
          accessibilityLabel={t('insights.calendar.close')}
          accessibilityRole="button"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View accessibilityViewIsModal style={styles.panel}>
          <Text variant="muted">{label}</Text>
          <View style={styles.monthHeader}>
            <Pressable
              accessibilityLabel={t('insights.calendar.previousMonth')}
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => setVisibleMonth((current) => shiftCalendarMonth(current, -1))}
              style={({ pressed }) => [styles.iconButton, pressed ? styles.pressed : null]}
            >
              <Ionicons color={theme.colors.textPrimary} name="chevron-back" size={22} />
            </Pressable>
            <Text variant="subtitle">{calendarMonthTitle(visibleMonth, language)}</Text>
            <Pressable
              accessibilityLabel={t('insights.calendar.nextMonth')}
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => setVisibleMonth((current) => shiftCalendarMonth(current, 1))}
              style={({ pressed }) => [styles.iconButton, pressed ? styles.pressed : null]}
            >
              <Ionicons color={theme.colors.textPrimary} name="chevron-forward" size={22} />
            </Pressable>
          </View>
          <View style={styles.calendarGrid}>
            {(t('insights.calendar.weekdays', { returnObjects: true }) as string[]).map((weekday) => (
              <View key={weekday} style={styles.dayCell}>
                <Text style={styles.weekday} variant="muted">
                  {weekday}
                </Text>
              </View>
            ))}
            {days.map((day, index) =>
              day ? (
                <Pressable
                  accessibilityLabel={`${day.date}${
                    day.date === value ? `, ${t('insights.calendar.selected')}` : ''
                  }`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: day.date === value }}
                  key={day.date}
                  onPress={() => choose(day.date)}
                  style={({ pressed }) => [
                    styles.dayCell,
                    styles.dayButton,
                    day.date === today ? styles.today : null,
                    day.date === value ? styles.selectedDay : null,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <Text style={day.date === value ? styles.selectedDayText : undefined}>
                    {day.day}
                  </Text>
                </Pressable>
              ) : (
                <View key={`blank-${index}`} style={styles.dayCell} />
              ),
            )}
          </View>
          <View style={styles.actions}>
            <MoonButton label={t('insights.calendar.cancel')} onPress={onClose} variant="ghost" />
            <MoonButton
              disabled={!value}
              label={t('insights.calendar.clear')}
              onPress={() => choose(undefined)}
              variant="secondary"
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    actions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
      justifyContent: 'flex-end',
    },
    backdrop: {
      alignItems: 'center',
      backgroundColor: theme.colors.overlay,
      flex: 1,
      justifyContent: 'center',
      padding: theme.spacing.md,
    },
    calendarGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
    },
    dayButton: {
      borderRadius: theme.radii.pill,
    },
    dayCell: {
      alignItems: 'center',
      aspectRatio: 1,
      justifyContent: 'center',
      width: '14.2857%',
    },
    iconButton: {
      alignItems: 'center',
      borderRadius: theme.radii.pill,
      height: 44,
      justifyContent: 'center',
      width: 44,
    },
    monthHeader: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    panel: {
      backgroundColor: theme.colors.backgroundMid,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.xl,
      borderWidth: theme.borders.regular,
      gap: theme.spacing.md,
      maxWidth: 420,
      padding: theme.spacing.md,
      elevation: theme.shadows.panel.elevation,
      shadowColor: theme.shadows.panel.color,
      shadowOpacity: theme.shadows.panel.opacity,
      shadowRadius: theme.shadows.panel.radius,
      width: '100%',
    },
    pressed: {
      opacity: theme.opacity.pressed,
    },
    selectedDay: {
      backgroundColor: theme.colors.primary,
    },
    selectedDayText: {
      color: theme.colors.textPrimary,
      fontWeight: '700',
    },
    today: {
      borderColor: theme.colors.primarySoft,
      borderWidth: theme.borders.regular,
    },
    weekday: {
      textAlign: 'center',
    },
  });
}
