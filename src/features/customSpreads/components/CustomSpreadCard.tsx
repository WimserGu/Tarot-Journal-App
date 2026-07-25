import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { MysticText } from '@/components/mystic';
import { useAppTheme } from '@/theme/useAppTheme';
import {
  clampCustomSpreadSwipe,
  CUSTOM_SPREAD_ACTION_WIDTH,
  isCustomSpreadHorizontalSwipe,
  shouldOpenCustomSpreadSwipe,
} from '../customSpreadSwipe';
import type { CustomSpread } from '../customSpreadTypes';
import { CustomSpreadThumbnail } from './CustomSpreadThumbnail';

export function CustomSpreadCard({
  expanded,
  onClose,
  onDelete,
  onDraw,
  onEdit,
  onOpen,
  onSwipeActiveChange,
  spread,
}: {
  expanded: boolean;
  onClose(): void;
  onDelete(): void;
  onDraw(): void;
  onEdit(): void;
  onOpen(): void;
  onSwipeActiveChange?(active: boolean): void;
  spread: CustomSpread;
}) {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const summary = t('draw.customList.summary', {
    count: spread.cardCount,
    deck: t(`draw.deckModes.${spread.deckMode}`),
    reversal: t(`draw.reversalOptions.${spread.reversalMode}.label`),
  });
  const translateX = useRef(new Animated.Value(expanded ? -CUSTOM_SPREAD_ACTION_WIDTH : 0)).current;
  const startOffset = useRef(0);
  const currentOffset = useRef(expanded ? -CUSTOM_SPREAD_ACTION_WIDTH : 0);
  const lastGestureX = useRef(0);
  const closingSwipeRef = useRef(false);
  const suppressPressUntil = useRef(0);
  const mounted = useRef(false);
  const [closingSwipe, setClosingSwipe] = useState(false);
  const [swiping, setSwiping] = useState(false);

  const animateTo = useCallback((value: number, onComplete?: () => void) => {
    currentOffset.current = value;
    Animated.spring(translateX, {
      damping: 24,
      mass: 0.7,
      stiffness: 260,
      toValue: value,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onComplete?.();
    });
  }, [translateX]);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    if (!expanded) setSwiping(false);
    animateTo(expanded ? -CUSTOM_SPREAD_ACTION_WIDTH : 0);
  }, [animateTo, expanded]);

  useEffect(() => () => onSwipeActiveChange?.(false), [onSwipeActiveChange]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          isCustomSpreadHorizontalSwipe(gesture.dx, gesture.dy),
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          isCustomSpreadHorizontalSwipe(gesture.dx, gesture.dy),
        onPanResponderGrant: () => {
          lastGestureX.current = 0;
          closingSwipeRef.current = false;
          setClosingSwipe(false);
          setSwiping(true);
          onSwipeActiveChange?.(true);
          translateX.stopAnimation();
          startOffset.current = expanded ? -CUSTOM_SPREAD_ACTION_WIDTH : 0;
        },
        onPanResponderMove: (_, gesture) => {
          const directionDelta = gesture.dx - lastGestureX.current;
          if (directionDelta > 2 && !closingSwipeRef.current) {
            closingSwipeRef.current = true;
            setClosingSwipe(true);
          } else if (directionDelta < -2 && closingSwipeRef.current) {
            closingSwipeRef.current = false;
            setClosingSwipe(false);
          }
          lastGestureX.current = gesture.dx;
          const next = clampCustomSpreadSwipe(startOffset.current + gesture.dx);
          currentOffset.current = next;
          translateX.setValue(next);
        },
        onPanResponderRelease: (_, gesture) => {
          suppressPressUntil.current = Date.now() + 180;
          const open = shouldOpenCustomSpreadSwipe(currentOffset.current, gesture.vx);
          onSwipeActiveChange?.(false);
          if (open) {
            closingSwipeRef.current = false;
            setClosingSwipe(false);
            onOpen();
            animateTo(-CUSTOM_SPREAD_ACTION_WIDTH);
          } else {
            closingSwipeRef.current = true;
            setClosingSwipe(true);
            setSwiping(false);
            onClose();
            animateTo(0);
          }
        },
        onPanResponderTerminate: () => {
          onSwipeActiveChange?.(false);
          closingSwipeRef.current = false;
          setClosingSwipe(false);
          if (!expanded) setSwiping(false);
          animateTo(expanded ? -CUSTOM_SPREAD_ACTION_WIDTH : 0);
        },
        onPanResponderTerminationRequest: () => false,
      }),
    [animateTo, expanded, onClose, onOpen, onSwipeActiveChange, translateX],
  );

  return (
    <View
      style={[
        styles.row,
        {
          backgroundColor: theme.colors.backgroundMid,
          borderColor: theme.colors.glassBorder,
          borderRadius: theme.radii.lg,
        },
      ]}
    >
      {(expanded || swiping) && !closingSwipe ? <View style={styles.actions}>
        <Pressable
          accessibilityLabel={t('draw.customList.editAccessibility', { name: spread.name })}
          accessibilityRole="button"
          onPress={onEdit}
          style={({ pressed }) => [
            styles.action,
            {
              backgroundColor: theme.colors.backgroundMid,
              borderLeftColor: theme.colors.divider,
              opacity: pressed ? theme.opacity.pressed : 1,
            },
          ]}
        >
          <Ionicons color={theme.icons.secondary} name="create-outline" size={20} />
          <MysticText variant="caption">{t('draw.customList.edit')}</MysticText>
        </Pressable>
        <Pressable
          accessibilityLabel={t('draw.customList.deleteAccessibility', { name: spread.name })}
          accessibilityRole="button"
          onPress={onDelete}
          style={({ pressed }) => [
            styles.action,
            {
              backgroundColor: theme.colors.backgroundSoft,
              borderLeftColor: theme.colors.divider,
              opacity: pressed ? theme.opacity.pressed : 1,
            },
          ]}
        >
          <Ionicons color={theme.icons.danger} name="trash-outline" size={20} />
          <MysticText style={{ color: theme.colors.danger }} variant="caption">{t('draw.customList.delete')}</MysticText>
        </Pressable>
      </View> : null}

      <Animated.View
        {...panResponder.panHandlers}
        style={[
          styles.foreground,
          {
            backgroundColor: theme.colors.glassSubtle,
            borderColor: theme.colors.primarySoft,
            borderRadius: theme.radii.lg,
            transform: [{ translateX }],
          },
        ]}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View style={[styles.cardGlow, { backgroundColor: theme.gradients.glow[0] }]} />
          <View style={[styles.cardVeil, { backgroundColor: theme.colors.glassSubtle }]} />
        </View>
        <Pressable
          accessibilityActions={[{ name: 'activate' }, { name: 'edit', label: t('draw.customList.edit') }, { name: 'delete', label: t('draw.customList.delete') }]}
          accessibilityHint={t('draw.customList.accessibilityHint')}
          accessibilityLabel={`${spread.name}, ${summary}`}
          accessibilityRole="button"
          onAccessibilityAction={(event) => {
            if (event.nativeEvent.actionName === 'edit') onEdit();
            else if (event.nativeEvent.actionName === 'delete') onDelete();
            else onDraw();
          }}
          onPress={() => {
            if (Date.now() < suppressPressUntil.current) return;
            onDraw();
          }}
          style={({ pressed }) => [
            styles.card,
            {
              opacity: pressed ? 0.94 : 1,
              transform: [{ scale: pressed ? theme.motion.pressedScale : 1 }],
            },
          ]}
        >
          <View style={styles.copy}>
            <MysticText
              numberOfLines={1}
              style={{ color: theme.colors.textPrimary, letterSpacing: 0.3 }}
              variant="subtitle"
            >
              {spread.name}
            </MysticText>
            <MysticText
              numberOfLines={2}
              style={{ color: theme.colors.textSecondary }}
              variant="caption"
            >
              {summary}
            </MysticText>
            <View style={styles.hint}>
              <Ionicons color={theme.colors.warm} name="sparkles-outline" size={12} />
              <MysticText style={{ color: theme.colors.textMuted }} variant="caption">
                {t('draw.customList.tapToDraw')}
              </MysticText>
            </View>
          </View>
          <View style={styles.thumbnail}>
            <CustomSpreadThumbnail compact height={82} positions={spread.positions} />
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  action: { alignItems: 'center', borderLeftWidth: 1, flex: 1, gap: 4, justifyContent: 'center' },
  actions: { bottom: 0, flexDirection: 'row', position: 'absolute', right: 0, top: 0, width: CUSTOM_SPREAD_ACTION_WIDTH },
  card: { alignItems: 'center', flex: 1, flexDirection: 'row', gap: 18, paddingHorizontal: 18, paddingVertical: 15 },
  cardGlow: { borderRadius: 100, height: 150, opacity: 0.34, position: 'absolute', right: -40, top: -70, width: 180 },
  cardVeil: { bottom: -38, borderRadius: 80, height: 80, left: 20, opacity: 0.38, position: 'absolute', width: 180 },
  copy: { flex: 1, gap: 7, minWidth: 0 },
  foreground: { borderWidth: 1, height: '100%', overflow: 'hidden', width: '100%' },
  hint: { alignItems: 'center', flexDirection: 'row', gap: 5, marginTop: 1 },
  row: { height: 122, overflow: 'hidden', position: 'relative' },
  thumbnail: { opacity: 0.82, width: 108 },
});
