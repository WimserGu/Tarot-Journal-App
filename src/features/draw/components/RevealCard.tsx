import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { CardOrientation, ReversalVariant } from '@/domain/types';
import {
  reversalAccessibilityLabel,
  reversalStateLabel,
  reversalVariantForArtworkInspection,
} from '@/features/draw/reversalPresentation';
import {
  getCardArtworkRotation,
  getCardRevealRotation,
  getTraditionalReversalInspectionRotation,
} from '@/features/tarot/artwork/tarotArtworkRegistry';
import { CARD_TABLE_HEIGHT, CARD_TABLE_WIDTH, CardArtwork } from './CardArtwork';
import { FaceDownCard } from './FaceDownCard';
import { normalizeLanguage } from '@/i18n/languagePreference';

export const RevealCard = memo(function RevealCard({
  revealed,
  label,
  cardId,
  name,
  orientation,
  reversalVariant,
}: {
  revealed: boolean;
  label: string;
  cardId: number;
  name: string;
  orientation: CardOrientation;
  reversalVariant?: ReversalVariant;
}) {
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const [reduceMotion, setReduceMotion] = useState(false);
  const [frontReady, setFrontReady] = useState(revealed);
  const opacity = useState(new Animated.Value(revealed ? 1 : 0))[0];
  const rotation = useState(
    new Animated.Value(revealed ? getCardArtworkRotation(orientation, reversalVariant ?? null) : 0),
  )[0];
  const [showTraditionalReversal, setShowTraditionalReversal] = useState(false);
  const handleFrontLoad = useCallback(() => setFrontReady(true), []);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
  }, []);
  useEffect(() => {
    if (revealed && frontReady && !reduceMotion) {
      const revealRotation = getCardRevealRotation(orientation, reversalVariant ?? null, false);
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: revealRotation.duration,
          useNativeDriver: true,
        }),
        Animated.timing(rotation, {
          toValue: revealRotation.to,
          duration: revealRotation.duration,
          useNativeDriver: true,
        }),
      ]).start();
    }
    if (revealed && frontReady && reduceMotion) {
      const revealRotation = getCardRevealRotation(orientation, reversalVariant ?? null, true);
      opacity.setValue(1);
      rotation.setValue(revealRotation.to);
    }
  }, [frontReady, opacity, orientation, reduceMotion, revealed, reversalVariant, rotation]);
  useEffect(() => setShowTraditionalReversal(false), [cardId, orientation, reversalVariant]);
  const variant = reversalVariant ?? null;
  const isDualReversal = orientation === 'reversed' && variant !== null;
  const displayedVariant = reversalVariantForArtworkInspection(
    variant,
    isDualReversal && showTraditionalReversal,
  );
  const accessibilityLabel = `${name}, ${reversalAccessibilityLabel(orientation, variant, language)}`;
  const animatedRotation = useMemo(
    () =>
      rotation.interpolate({
        inputRange: [-180, -30, 0, 30, 180],
        outputRange: ['-180deg', '-30deg', '0deg', '30deg', '180deg'],
      }),
    [rotation],
  );
  const counterRotation = useMemo(
    () =>
      rotation.interpolate({
        inputRange: [-180, -30, 0, 30, 180],
        outputRange: ['180deg', '30deg', '0deg', '-30deg', '-180deg'],
      }),
    [rotation],
  );
  const backOpacity = useMemo(
    () => opacity.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
    [opacity],
  );
  const toggleTraditionalReversal = () => {
    const nextShowTraditional = !showTraditionalReversal;
    const nextVariant = reversalVariantForArtworkInspection(variant, nextShowTraditional);
    setShowTraditionalReversal(nextShowTraditional);
    const targetRotation = nextShowTraditional
      ? getTraditionalReversalInspectionRotation(variant)
      : getCardArtworkRotation(orientation, nextVariant);
    rotation.stopAnimation();
    if (reduceMotion) {
      rotation.setValue(targetRotation);
      return;
    }
    Animated.timing(rotation, {
      toValue: targetRotation,
      duration: 220,
      useNativeDriver: true,
    }).start();
  };
  const originalStateLabel = reversalStateLabel(orientation, variant, language);
  const rotationButtonLabel = showTraditionalReversal
    ? t('draw.table.restoreOrientation', { orientation: originalStateLabel })
    : t('draw.table.showFullReversal', { orientation: originalStateLabel });
  const displayedRotation = showTraditionalReversal
    ? getTraditionalReversalInspectionRotation(variant)
    : getCardArtworkRotation(orientation, displayedVariant);
  const buttonOrbitRotation = reduceMotion ? `${displayedRotation}deg` : animatedRotation;
  const buttonCounterRotation = reduceMotion ? `${-displayedRotation}deg` : counterRotation;
  const canReveal = revealed && frontReady;
  return (
    <View
      accessibilityLabel={
        canReveal
          ? accessibilityLabel
          : t('draw.table.faceDownAccessibility', { label })
      }
      style={[styles.container, !canReveal ? styles.preloadClip : null]}
    >
      <Animated.View
        accessibilityElementsHidden={!canReveal}
        importantForAccessibility={canReveal ? 'auto' : 'no-hide-descendants'}
        style={{ opacity: canReveal && !reduceMotion ? opacity : 1 }}
      >
        <CardArtwork
          accessibilityLabel={accessibilityLabel}
          animatedRotation={reduceMotion ? undefined : animatedRotation}
          cardId={cardId}
          onLoad={handleFrontLoad}
          orientation={orientation}
          reversalDisplay="directional"
          reversalVariant={displayedVariant}
          size="table"
        />
      </Animated.View>
      <Animated.View
        accessibilityElementsHidden={canReveal}
        importantForAccessibility={canReveal ? 'no-hide-descendants' : 'auto'}
        pointerEvents="none"
        style={[
          styles.faceDownLayer,
          {
            opacity: canReveal && !reduceMotion ? backOpacity : canReveal ? 0 : 1,
          },
        ]}
      >
        <FaceDownCard label={label} size="table" />
      </Animated.View>
      {canReveal && isDualReversal ? (
        <Animated.View
          pointerEvents="box-none"
          style={[styles.buttonOrbit, { transform: [{ rotate: buttonOrbitRotation }] }]}
        >
          <Animated.View
            style={[
              styles.buttonAnchor,
              variant === 'left' ? styles.leftButton : styles.rightButton,
              { transform: [{ rotate: buttonCounterRotation }] },
            ]}
          >
            <Pressable
              accessibilityLabel={rotationButtonLabel}
              accessibilityRole="button"
              accessibilityState={{ selected: showTraditionalReversal }}
              hitSlop={7}
              onPress={(event) => {
                event.stopPropagation();
                toggleTraditionalReversal();
              }}
              style={({ pressed }) => [
                styles.rotationButton,
                pressed ? styles.rotationButtonPressed : null,
              ]}
            >
              <Text style={styles.rotationButtonText}>{variant === 'left' ? '↺' : '↻'}</Text>
            </Pressable>
          </Animated.View>
        </Animated.View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  buttonAnchor: {
    position: 'absolute',
    top: -13,
  },
  buttonOrbit: {
    height: CARD_TABLE_HEIGHT,
    left: 0,
    position: 'absolute',
    top: 0,
    width: CARD_TABLE_WIDTH,
    zIndex: 2,
  },
  container: { height: CARD_TABLE_HEIGHT, position: 'relative', width: CARD_TABLE_WIDTH },
  faceDownLayer: { left: 0, position: 'absolute', top: 0 },
  leftButton: { left: -13 },
  rightButton: { right: -13 },
  preloadClip: { overflow: 'hidden' },
  rotationButton: {
    alignItems: 'center',
    backgroundColor: '#102A24DD',
    borderColor: '#DCE8E3',
    borderRadius: 13,
    borderWidth: 1,
    height: 26,
    justifyContent: 'center',
    width: 26,
  },
  rotationButtonPressed: { backgroundColor: '#3B6A58' },
  rotationButtonText: { color: '#FFFFFF', fontSize: 17, lineHeight: 20 },
});
