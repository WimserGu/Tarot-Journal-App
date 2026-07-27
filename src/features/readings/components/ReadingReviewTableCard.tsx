import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  Animated,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

import { MysticText as Text } from '@/components/mystic';
import type { CustomSpreadPositionOrientation } from '@/domain/types';
import { CardArtwork } from '@/features/draw/components/CardArtwork';
import {
  reversalAccessibilityLabel,
  reversalStateLabel,
} from '@/features/draw/reversalPresentation';
import type { AppTheme } from '@/theme/types';
import { useAppTheme } from '@/theme/useAppTheme';
import { normalizeLanguage } from '@/i18n/languagePreference';

import {
  readingReviewArtworkRotation,
  type ReadingReviewTableCard as ReadingReviewTableCardValue,
} from '../readingReviewTable';

export const READING_REVIEW_CARD_BOUNDS = { width: 140, height: 226 } as const;
export const READING_REVIEW_COMPACT_CARD_BOUNDS = { width: 100, height: 164 } as const;

export function readingReviewCardBounds(
  cardCount: number,
  orientation: CustomSpreadPositionOrientation = 'portrait',
) {
  const portrait = cardCount > 1
    ? READING_REVIEW_COMPACT_CARD_BOUNDS
    : READING_REVIEW_CARD_BOUNDS;
  return orientation === 'portrait'
    ? portrait
    : { width: portrait.height, height: portrait.width };
}

export function ReadingReviewTableCard({
  card,
  compact,
  fullyReversed,
  onToggleFullReversal,
}: {
  card: ReadingReviewTableCardValue;
  compact: boolean;
  fullyReversed: boolean;
  onToggleFullReversal: () => void;
}) {
  const { theme } = useAppTheme();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const styles = createStyles(theme);
  const orientationLabel = reversalStateLabel(
    card.orientation,
    card.reversalVariant,
    language,
  );
  const [reduceMotion, setReduceMotion] = useState(false);
  const rotation = useState(
    () =>
      new Animated.Value(
        readingReviewArtworkRotation(
          card.orientation,
          card.reversalVariant,
          fullyReversed,
        ),
      ),
  )[0];

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
  }, []);

  useEffect(() => {
    const target = readingReviewArtworkRotation(
      card.orientation,
      card.reversalVariant,
      fullyReversed,
    );
    rotation.stopAnimation();
    if (reduceMotion) {
      rotation.setValue(target);
      return;
    }
    Animated.timing(rotation, {
      duration: theme.motion.normal,
      toValue: target,
      useNativeDriver: true,
    }).start();
  }, [
    card.orientation,
    card.reversalVariant,
    fullyReversed,
    reduceMotion,
    rotation,
    theme.motion.normal,
  ]);

  const animatedRotation = useMemo(
    () =>
      rotation.interpolate({
        inputRange: [-180, -30, 0, 30, 180],
        outputRange: ['-180deg', '-30deg', '0deg', '30deg', '180deg'],
      }),
    [rotation],
  );
  const controlDirection =
    card.orientation === 'reversed' &&
    (card.reversalVariant === 'left' || card.reversalVariant === 'right')
      ? card.reversalVariant
      : null;
  return (
    <View style={styles.orientationFrame}>
    <View style={card.layoutOrientation === 'landscape' ? styles.landscape : null}>
    <View style={[styles.container, compact ? styles.containerCompact : null]}>
      <View style={[styles.artwork, compact ? styles.artworkCompact : null]}>
        <CardArtwork
          accessibilityLabel={`${card.cardName}, ${reversalAccessibilityLabel(
            card.orientation,
            card.reversalVariant,
            language,
          )}`}
          animatedRotation={animatedRotation}
          cardId={card.tarotCardId}
          orientation={card.orientation}
          reversalDisplay="directional"
          reversalVariant={card.reversalVariant}
          size={compact ? 'reviewCompact' : 'review'}
        />
        {controlDirection ? (
          <Pressable
            accessibilityLabel={
              fullyReversed
                ? t('readingTable.restoreTiltAccessibility', {
                    card: card.cardName,
                    orientation: orientationLabel,
                  })
                : t('readingTable.fullReversalAccessibility', {
                    card: card.cardName,
                  })
            }
            accessibilityRole="button"
            accessibilityState={{ selected: fullyReversed }}
            hitSlop={8}
            onPress={(event) => {
              event.stopPropagation();
              onToggleFullReversal();
            }}
            style={({ pressed }) => [
              styles.orientationButton,
              compact ? styles.orientationButtonCompact : null,
              controlDirection === 'left' ? styles.orientationButtonLeft : null,
              controlDirection !== 'left' ? styles.orientationButtonRight : null,
              pressed ? styles.orientationButtonPressed : null,
            ]}
          >
            <Text style={styles.rotationButtonText}>
              {controlDirection === 'left' ? '↺' : '↻'}
            </Text>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.caption}>
        <Text numberOfLines={1} style={styles.cardOrder} variant="caption">
          {card.order}
        </Text>
      </View>
    </View>
    </View>
    </View>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    artwork: {
      alignItems: 'center',
      height: 196,
      justifyContent: 'center',
      position: 'relative',
    },
    artworkCompact: {
      height: 134,
    },
    caption: {
      backgroundColor: theme.colors.overlay,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.pill,
      borderWidth: theme.borders.hairline,
      height: 26,
      justifyContent: 'center',
      width: 26,
    },
    container: {
      alignItems: 'center',
      gap: 4,
      height: READING_REVIEW_CARD_BOUNDS.height,
      paddingHorizontal: 2,
      width: READING_REVIEW_CARD_BOUNDS.width,
    },
    containerCompact: {
      height: READING_REVIEW_COMPACT_CARD_BOUNDS.height,
      width: READING_REVIEW_COMPACT_CARD_BOUNDS.width,
    },
    orientationButton: {
      alignItems: 'center',
      backgroundColor: theme.colors.backgroundMid,
      borderColor: theme.colors.moonlight,
      borderRadius: theme.radii.pill,
      borderWidth: 1,
      height: 30,
      justifyContent: 'center',
      position: 'absolute',
      top: -11,
      width: 30,
      zIndex: 3,
    },
    orientationButtonLeft: {
      left: 0,
    },
    orientationButtonCompact: {
      height: 26,
      top: -8,
      width: 26,
    },
    orientationButtonPressed: {
      backgroundColor: theme.colors.primary,
    },
    orientationButtonRight: {
      right: 0,
    },
    orientationFrame: { alignItems: 'center', flex: 1, justifyContent: 'center' },
    landscape: { transform: [{ rotate: '90deg' }] },
    cardOrder: {
      color: theme.colors.textSecondary,
      fontWeight: '700',
      textAlign: 'center',
    },
    rotationButtonText: {
      color: theme.colors.textPrimary,
      fontSize: 18,
      lineHeight: 20,
    },
  });
}
