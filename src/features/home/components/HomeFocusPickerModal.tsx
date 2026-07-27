import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MysticText as Text } from '@/components/mystic';
import type {
  HomeFocusPickerOptions,
  HomeFocusTargetOption,
} from '@/features/home/homeFocusModel';
import type {
  HomeFocusMode,
  HomeFocusPreference,
} from '@/features/home/homeFocusPreference';
import type { AppTheme } from '@/theme/types';
import { useAppTheme } from '@/theme/useAppTheme';

const modes: readonly {
  descriptionKey: string;
  labelKey: string;
  mode: HomeFocusMode;
}[] = [
  {
    mode: 'latest-reading',
    labelKey: 'home.focus.latestReading',
    descriptionKey: 'home.focus.latestReadingDescription',
  },
  {
    mode: 'daily-question',
    labelKey: 'home.focus.dailyQuestion',
    descriptionKey: 'home.focus.dailyQuestionDescription',
  },
  {
    mode: 'pinned-topic',
    labelKey: 'home.focus.topic',
    descriptionKey: 'home.focus.topicDescription',
  },
  {
    mode: 'pinned-reading',
    labelKey: 'home.focus.favoriteReading',
    descriptionKey: 'home.focus.favoriteReadingDescription',
  },
];

function preferenceMode(preference: HomeFocusPreference): HomeFocusMode {
  return preference.mode;
}

function targetId(preference: HomeFocusPreference): string | null {
  if (preference.mode === 'daily-question') return preference.questionTemplateId;
  if (preference.mode === 'pinned-topic') return preference.topicId;
  if (preference.mode === 'pinned-reading') return preference.readingId;
  return null;
}

export function HomeFocusPickerModal({
  current,
  onClose,
  onSelect,
  options,
  visible,
}: {
  current: HomeFocusPreference;
  onClose: () => void;
  onSelect: (preference: HomeFocusPreference) => void;
  options: HomeFocusPickerOptions;
  visible: boolean;
}) {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const styles = createStyles(theme);
  const [targetMode, setTargetMode] = useState<Exclude<HomeFocusMode, 'latest-reading'> | null>(
    null,
  );

  useEffect(() => {
    if (!visible) setTargetMode(null);
  }, [visible]);

  const targetOptions: HomeFocusTargetOption[] =
    targetMode === 'daily-question'
      ? options.dailyQuestions
      : targetMode === 'pinned-topic'
        ? options.topics
        : targetMode === 'pinned-reading'
          ? options.favoriteReadings
          : [];
  const targetTitle =
    targetMode === 'daily-question'
      ? t('home.focus.selectQuestion')
      : targetMode === 'pinned-topic'
        ? t('home.focus.selectTopic')
        : t('home.focus.selectFavorite');

  const selectTarget = (id: string) => {
    if (targetMode === 'daily-question') {
      onSelect({ mode: targetMode, questionTemplateId: id });
    } else if (targetMode === 'pinned-topic') {
      onSelect({ mode: targetMode, topicId: id });
    } else if (targetMode === 'pinned-reading') {
      onSelect({ mode: targetMode, readingId: id });
    }
  };

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <SafeAreaView style={styles.overlay}>
        <Pressable
          accessibilityLabel={t('home.focus.closeSettings')}
          onPress={onClose}
          style={styles.backdrop}
        />
        <View style={styles.sheet}>
          <View style={styles.header}>
            {targetMode ? (
              <Pressable
                accessibilityLabel={t('home.focus.backModes')}
                onPress={() => setTargetMode(null)}
                style={styles.iconButton}
              >
                <Ionicons color={theme.colors.textPrimary} name="arrow-back" size={21} />
              </Pressable>
            ) : null}
            <Text style={styles.headerTitle} variant="pageTitle">
              {targetMode ? targetTitle : t('home.focus.sheetTitle')}
            </Text>
            <Pressable
              accessibilityLabel={t('home.focus.close')}
              onPress={onClose}
              style={styles.iconButton}
            >
              <Ionicons color={theme.colors.textPrimary} name="close" size={22} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.list}>
            {targetMode
              ? targetOptions.map((option) => {
                  const selected =
                    preferenceMode(current) === targetMode &&
                    targetId(current) === option.id;
                  return (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      key={option.id}
                      onPress={() => selectTarget(option.id)}
                      style={({ pressed }) => [
                        styles.option,
                        selected ? styles.optionSelected : null,
                        pressed ? styles.pressed : null,
                      ]}
                    >
                      <View style={styles.optionCopy}>
                        <Text>{option.label}</Text>
                        <Text variant="caption">{option.description}</Text>
                      </View>
                      {selected ? (
                        <Ionicons color={theme.colors.primarySoft} name="checkmark-circle" size={22} />
                      ) : null}
                    </Pressable>
                  );
                })
              : modes.map((option) => {
                  const selected = preferenceMode(current) === option.mode;
                  return (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      key={option.mode}
                      onPress={() => {
                        if (option.mode === 'latest-reading') {
                          onSelect({ mode: option.mode });
                        } else {
                          setTargetMode(option.mode);
                        }
                      }}
                      style={({ pressed }) => [
                        styles.option,
                        selected ? styles.optionSelected : null,
                        pressed ? styles.pressed : null,
                      ]}
                    >
                      <View style={styles.optionCopy}>
                        <Text>{t(option.labelKey)}</Text>
                        <Text variant="caption">{t(option.descriptionKey)}</Text>
                      </View>
                      {selected ? (
                        <Ionicons color={theme.colors.primarySoft} name="checkmark-circle" size={22} />
                      ) : (
                        <Ionicons color={theme.colors.textMuted} name="chevron-forward" size={20} />
                      )}
                    </Pressable>
                  );
                })}
            {targetMode && targetOptions.length === 0 ? (
              <Text variant="caption">
                {t(
                  targetMode === 'daily-question'
                    ? 'home.focus.emptyQuestion'
                    : targetMode === 'pinned-topic'
                      ? 'home.focus.emptyTopic'
                      : 'home.focus.emptyFavorite',
                )}
              </Text>
            ) : null}
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    backdrop: {
      ...StyleSheet.absoluteFillObject,
    },
    header: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    headerTitle: {
      flex: 1,
    },
    iconButton: {
      alignItems: 'center',
      height: 42,
      justifyContent: 'center',
      width: 42,
    },
    list: {
      gap: theme.spacing.sm,
      paddingBottom: theme.spacing.xl,
    },
    option: {
      alignItems: 'center',
      backgroundColor: theme.colors.glassSubtle,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.md,
      borderWidth: 1,
      flexDirection: 'row',
      gap: theme.spacing.md,
      minHeight: 64,
      padding: theme.spacing.md,
    },
    optionCopy: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    optionSelected: {
      backgroundColor: theme.colors.glassElevated,
      borderColor: theme.colors.primarySoft,
    },
    overlay: {
      backgroundColor: theme.colors.overlay,
      flex: 1,
      justifyContent: 'flex-end',
    },
    pressed: {
      opacity: theme.opacity.pressed,
    },
    sheet: {
      backgroundColor: theme.colors.backgroundMid,
      borderColor: theme.colors.glassBorder,
      borderTopLeftRadius: theme.radii.xl,
      borderTopRightRadius: theme.radii.xl,
      borderWidth: 1,
      gap: theme.spacing.md,
      maxHeight: '82%',
      padding: theme.spacing.lg,
    },
  });
}
