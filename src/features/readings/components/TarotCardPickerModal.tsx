import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { MysticText as Text } from '@/components/mystic';
import type { TarotCard } from '@/domain/types';
import { CardArtwork } from '@/features/draw/components/CardArtwork';
import type { AppTheme } from '@/theme/types';
import { useAppTheme } from '@/theme/useAppTheme';
import { normalizeLanguage } from '@/i18n/languagePreference';
import { readingCopyCardName } from '@/features/draw/copyReadingPrompt';

import {
  defaultTarotCardPickerFilters,
  applyArcanaFilter,
  filterTarotCards,
  hasActiveTarotCardPickerFilters,
  isTarotCardSelected,
  resetTarotCardPickerFilters,
  type ArcanaFilter,
  type SuitFilter,
} from '../tarotCardPickerState';

type TarotCardPickerModalProps = {
  cards: readonly TarotCard[];
  onClose: () => void;
  onSelect: (card: TarotCard) => void;
  selectedCardIds: readonly number[];
  visible: boolean;
};

const arcanaFilters: readonly { label: string; value: ArcanaFilter }[] = [
  { label: 'all', value: 'all' },
  { label: 'major', value: 'major' },
  { label: 'minor', value: 'minor' },
];

const suitFilters: readonly { label: string; value: SuitFilter }[] = [
  { label: 'allSuits', value: 'all' },
  { label: 'wands', value: 'wands' },
  { label: 'cups', value: 'cups' },
  { label: 'swords', value: 'swords' },
  { label: 'pentacles', value: 'pentacles' },
];

const suitLabels = {
  cups: 'cups',
  pentacles: 'pentacles',
  swords: 'swords',
  wands: 'wands',
} as const;

export function TarotCardPickerModal({
  cards,
  onClose,
  onSelect,
  selectedCardIds,
  visible,
}: TarotCardPickerModalProps) {
  const { theme } = useAppTheme();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const styles = useMemo(() => createStyles(theme), [theme]);
  const colors = useMemo(
    () => ({
      accent: theme.colors.primarySoft,
      text: theme.colors.textPrimary,
      textMuted: theme.colors.textMuted,
    }),
    [theme],
  );
  const [filters, setFilters] = useState(defaultTarotCardPickerFilters);
  const matchingCards = useMemo(() => filterTarotCards(cards, filters), [cards, filters]);

  const selectCard = (card: TarotCard) => {
    setFilters(resetTarotCardPickerFilters());
    onSelect(card);
  };

  const clearFilters = () => setFilters(resetTarotCardPickerFilters());

  return (
    <Modal animationType="slide" onRequestClose={onClose} visible={visible}>
      <View style={styles.screen}>
        <View style={styles.header}>
          <Text variant="title">{t('readingForm.picker.title')}</Text>
          <Pressable accessibilityLabel={t('readingForm.picker.close')} onPress={onClose} style={styles.closeButton}>
            <Ionicons color={colors.text} name="close" size={24} />
          </Pressable>
        </View>
        <TextInput
          accessibilityLabel={t('readingForm.picker.search')}
          autoFocus
          onChangeText={(query) => setFilters((current) => ({ ...current, query }))}
          placeholder={t('readingForm.picker.searchPlaceholder')}
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
          value={filters.query}
        />
        <View style={styles.filterHeader}>
          <Text variant="muted">{t('readingForm.picker.category')}</Text>
          {hasActiveTarotCardPickerFilters(filters) ? (
            <Pressable
              accessibilityLabel={t('readingForm.picker.clearAccessibility')}
              accessibilityRole="button"
              onPress={clearFilters}
              style={({ pressed }) => [styles.clearButton, pressed ? styles.pressed : null]}
            >
              <Text style={styles.clearButtonText}>{t('readingForm.picker.clear')}</Text>
            </Pressable>
          ) : null}
        </View>
        <View style={styles.arcanaFilters}>
          {arcanaFilters.map((filter) => {
            const selected = filters.arcana === filter.value;

            return (
              <Pressable
                accessibilityLabel={t('readingForm.picker.filter', {
                  filter: t(`readingForm.picker.${filter.label}`),
                })}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                key={filter.value}
                onPress={() => setFilters((current) => applyArcanaFilter(current, filter.value))}
                style={({ pressed }) => [
                  styles.arcanaFilter,
                  selected ? styles.filterSelected : null,
                  pressed ? styles.pressed : null,
                ]}
              >
                <Text style={selected ? styles.filterSelectedText : undefined}>
                  {t(`readingForm.picker.${filter.label}`)}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {filters.arcana !== 'major' ? (
          <View style={styles.suitFilters}>
            {suitFilters.map((filter) => {
              const selected = filters.suit === filter.value;

              return (
                <Pressable
                  accessibilityLabel={t('readingForm.picker.filter', {
                    filter: t(`readingForm.picker.${filter.label}`),
                  })}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  key={filter.value}
                  onPress={() => setFilters((current) => ({ ...current, suit: filter.value }))}
                  style={({ pressed }) => [
                    styles.suitFilter,
                    selected ? styles.filterSelected : null,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <Text style={selected ? styles.filterSelectedText : undefined}>
                    {t(`readingForm.picker.${filter.label}`)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        <FlatList
          data={matchingCards}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          keyboardShouldPersistTaps="handled"
          keyExtractor={(card) => String(card.id)}
          ListEmptyComponent={<Text variant="muted">{t('readingForm.picker.empty')}</Text>}
          renderItem={({ item: card }) =>
            (() => {
              const selected = isTarotCardSelected(card.id, selectedCardIds);
              const categoryLabel = t(
                card.arcana === 'major' ? 'readingForm.picker.major' : 'readingForm.picker.minor',
              );
              const suitLabel =
                card.suit === null
                  ? null
                  : t(`readingForm.picker.${suitLabels[card.suit]}`);
              const cardName = readingCopyCardName(card, language);

              return (
                <Pressable
                  accessibilityLabel={t('readingForm.picker.select', {
                    card: cardName,
                    selected: selected ? t('readingForm.picker.selectedSuffix') : '',
                  })}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => selectCard(card)}
                  style={({ pressed }) => [
                    styles.cardRow,
                    selected ? styles.cardRowSelected : null,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <View style={styles.cardFace}>
                    <CardArtwork
                      accessibilityLabel={t('readingForm.picker.thumbnail', { card: cardName })}
                      cardId={card.id}
                      orientation="upright"
                      size="picker"
                    />
                  </View>
                  <View style={styles.cardCopy}>
                    <Text>{cardName}</Text>
                    <Text variant="muted">
                      {language === 'en' ? card.name_zh : card.name_en}
                    </Text>
                    <Text variant="muted">{suitLabel ?? categoryLabel}</Text>
                  </View>
                  {selected ? (
                    <View style={styles.selectedStatus}>
                      <Ionicons color={colors.accent} name="checkmark-circle" size={20} />
                      <Text style={styles.selectedText}>{t('readingForm.picker.selected')}</Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })()
          }
        />
      </View>
    </Modal>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    arcanaFilter: {
      alignItems: 'center',
      flex: 1,
      justifyContent: 'center',
      minHeight: 40,
      paddingHorizontal: theme.spacing.xs,
    },
    arcanaFilters: {
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.md,
      borderWidth: 1,
      flexDirection: 'row',
      overflow: 'hidden',
    },
    cardFace: {
      alignItems: 'center',
      alignSelf: 'stretch',
      backgroundColor: theme.colors.glassSubtle,
      justifyContent: 'center',
      minHeight: 72,
      paddingHorizontal: theme.spacing.sm,
      width: 76,
    },
    cardCopy: {
      flex: 1,
      flexShrink: 1,
      gap: theme.spacing.xs,
    },
    cardRow: {
      alignItems: 'center',
      backgroundColor: theme.colors.glass,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.md,
      borderWidth: 1,
      flexDirection: 'row',
      gap: theme.spacing.md,
      minHeight: 84,
      overflow: 'hidden',
      paddingRight: theme.spacing.md,
    },
    cardRowSelected: {
      borderColor: theme.colors.primarySoft,
      borderWidth: 2,
    },
    clearButton: {
      minHeight: 32,
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.xs,
    },
    clearButtonText: {
      color: theme.colors.primarySoft,
      fontWeight: '700',
    },
    closeButton: {
      alignItems: 'center',
      height: 44,
      justifyContent: 'center',
      width: 44,
    },
    header: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    filterHeader: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    filterSelected: {
      backgroundColor: theme.colors.primary,
    },
    filterSelectedText: {
      color: theme.colors.textPrimary,
      fontWeight: '700',
    },
    listContent: {
      gap: theme.spacing.sm,
      paddingBottom: theme.spacing.xl,
    },
    pressed: {
      opacity: theme.opacity.pressed,
    },
    screen: {
      backgroundColor: theme.colors.backgroundDeep,
      flex: 1,
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.xl,
    },
    selectedStatus: {
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    selectedText: {
      color: theme.colors.primarySoft,
      fontSize: theme.typography.caption,
      fontWeight: '700',
    },
    searchInput: {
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
    separator: {
      height: theme.spacing.xs,
    },
    suitFilter: {
      alignItems: 'center',
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.md,
      borderWidth: 1,
      justifyContent: 'center',
      minHeight: 36,
      paddingHorizontal: theme.spacing.sm,
    },
    suitFilters: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.xs,
    },
  });
}
