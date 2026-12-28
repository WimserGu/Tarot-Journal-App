import { memo, useEffect, useState } from 'react';
import { Animated, Image, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { CardOrientation, ReversalVariant } from '@/domain/types';
import {
  type ArtworkReversalDisplay,
  reversalVariantForArtworkDisplay,
} from '@/features/draw/reversalPresentation';
import { RWS_FALLBACK_FRONT_ASSET } from '@/features/tarot/artwork/rwsAssets';
import {
  artworkRotation,
  defaultDeckThemeId,
  getCardBackSource,
  getCardFrontSource,
} from '@/features/tarot/artwork/tarotArtworkRegistry';

export type ArtworkSize =
  | 'river'
  | 'table'
  | 'reviewCompact'
  | 'review'
  | 'focus'
  | 'picker';

export const TAROT_CARD_ASPECT_RATIO = 456 / 787;

const dimensions = {
  river: { width: 74, height: 128 },
  table: { width: 82, height: 142 },
  reviewCompact: { width: 76, height: 131 },
  review: { width: 112, height: 193 },
  focus: { width: 240, height: 414 },
  picker: { width: 46, height: 79 },
} as const;

export const CARD_TABLE_WIDTH = dimensions.table.width;
export const CARD_TABLE_HEIGHT = dimensions.table.height;

export const TarotCardArtworkImage = memo(function TarotCardArtworkImage({
  deckThemeId = defaultDeckThemeId,
  tarotCardId,
  side,
  orientation = 'upright',
  reversalVariant = null,
  reversalDisplay = 'traditional',
  animatedRotation,
  size = 'table',
  accessibilityLabel,
  onLoad,
}: {
  deckThemeId?: string;
  tarotCardId?: number;
  side: 'front' | 'back';
  orientation?: CardOrientation;
  reversalVariant?: ReversalVariant;
  reversalDisplay?: ArtworkReversalDisplay;
  animatedRotation?: Animated.AnimatedInterpolation<string | number>;
  size?: ArtworkSize;
  accessibilityLabel?: string;
  onLoad?: () => void;
}) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  useEffect(() => {
    setFailed(false);
    setLoadAttempt(0);
  }, [deckThemeId, side, tarotCardId]);
  const source =
    failed || (side === 'front' && tarotCardId === undefined)
      ? RWS_FALLBACK_FRONT_ASSET
      : side === 'back'
        ? getCardBackSource(deckThemeId)
        : getCardFrontSource(deckThemeId, tarotCardId!);
  const handleImageError = () => {
    // Local Metro assets can briefly fail while the native bundle/dev server is
    // becoming available. Remount the image once before showing the diagnostic
    // fallback so a transient request does not permanently hide a real card.
    if (!failed && loadAttempt === 0) {
      setLoadAttempt(1);
      return;
    }
    setFailed(true);
  };
  const imageKey = `${side}:${deckThemeId}:${tarotCardId ?? 'fallback'}:${loadAttempt}:${
    failed ? 'fallback' : 'asset'
  }`;
  const label =
    accessibilityLabel ??
    (side === 'back'
      ? t('draw.table.cardBackAccessibility')
      : t('draw.table.cardFrontAccessibility', { card: tarotCardId ?? '?' }));

  const displayedReversalVariant = reversalVariantForArtworkDisplay(
    reversalVariant,
    reversalDisplay,
  );

  return (
    <View
      style={[
        styles.frame,
        side === 'front' ? styles.frontFrame : styles.backFrame,
        dimensions[size],
      ]}
      testID={`tarot-artwork-${side}`}
    >
      {side === 'back' || animatedRotation === undefined ? (
        <Image
          accessibilityLabel={label}
          fadeDuration={0}
          key={imageKey}
          onError={handleImageError}
          onLoad={onLoad}
          resizeMethod="resize"
          resizeMode="contain"
          source={source}
          style={[
            styles.image,
            side === 'front'
              ? { transform: artworkRotation(orientation, displayedReversalVariant) }
              : null,
          ]}
        />
      ) : (
        <Animated.Image
          accessibilityLabel={label}
          fadeDuration={0}
          key={imageKey}
          onError={handleImageError}
          onLoad={onLoad}
          resizeMethod="resize"
          resizeMode="contain"
          source={source}
          style={[
            styles.image,
            {
              transform: animatedRotation
                ? [{ rotate: animatedRotation }]
                : artworkRotation(orientation, displayedReversalVariant),
            },
          ]}
        />
      )}
    </View>
  );
});

export const DeckCardBack = memo(function DeckCardBack({
  size = 'river',
  accessibilityLabel,
}: {
  size?: ArtworkSize;
  accessibilityLabel?: string;
}) {
  return <TarotCardArtworkImage accessibilityLabel={accessibilityLabel} side="back" size={size} />;
});

export const CardArtwork = memo(function CardArtwork({
  cardId,
  orientation,
  reversalVariant = null,
  reversalDisplay = 'traditional',
  animatedRotation,
  size = 'table',
  accessibilityLabel,
  onLoad,
}: {
  cardId: number;
  orientation: CardOrientation;
  reversalVariant?: ReversalVariant;
  reversalDisplay?: ArtworkReversalDisplay;
  animatedRotation?: Animated.AnimatedInterpolation<string | number>;
  size?: ArtworkSize;
  accessibilityLabel?: string;
  onLoad?: () => void;
}) {
  return (
    <TarotCardArtworkImage
      accessibilityLabel={accessibilityLabel}
      animatedRotation={animatedRotation}
      orientation={orientation}
      onLoad={onLoad}
      reversalDisplay={reversalDisplay}
      reversalVariant={reversalVariant}
      side="front"
      size={size}
      tarotCardId={cardId}
    />
  );
});

export const CardArtworkPreloader = memo(function CardArtworkPreloader({
  cardIds,
  deckThemeId = defaultDeckThemeId,
}: {
  cardIds: readonly number[];
  deckThemeId?: string;
}) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={styles.preloader}
    >
      {cardIds.map((cardId) => (
        <Image
          accessible={false}
          fadeDuration={0}
          key={cardId}
          source={getCardFrontSource(deckThemeId, cardId)}
          style={styles.preloadImage}
        />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  backFrame: {
    backgroundColor: '#123F37',
    borderColor: '#D7B956',
  },
  frame: {
    backgroundColor: '#E9E0CC',
    borderColor: '#D3C7AC',
    borderRadius: 6,
    borderWidth: 1,
    overflow: 'hidden',
  },
  frontFrame: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    overflow: 'visible',
  },
  image: { height: '100%', width: '100%' },
  preloadImage: { height: 1, width: 1 },
  preloader: {
    height: 1,
    opacity: 0,
    overflow: 'hidden',
    pointerEvents: 'none',
    position: 'absolute',
    width: 1,
  },
});
