import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, PanResponder, StyleSheet, View } from 'react-native';

import { MysticText } from '@/components/mystic';
import type { TodayQuestionSummary } from '@/features/home/homeData';
import {
  isTodayQuestionDeckSwipe,
  todayQuestionDeckDirection,
  type TodayQuestionDeckDirection,
} from '@/features/home/todayQuestionDeckGesture';
import { useAppTheme } from '@/theme/useAppTheme';

import { TodayQuestionCard } from './TodayQuestionCard';

type TodayQuestionDeckProps = {
  onEdit(question: TodayQuestionSummary): void;
  onStart(question: TodayQuestionSummary): void;
  onSwipeActiveChange?(active: boolean): void;
  questions: TodayQuestionSummary[];
  timeZone: string;
};

const MAX_VISIBLE_DECK_LAYERS = 3;
const DECK_HORIZONTAL_LAYER_OFFSET = 5;
const DECK_VERTICAL_LAYER_OFFSET = 8;
const DECK_RIGHT_GUTTER = 14;

function wrappedIndex(index: number, length: number): number {
  return (index + length) % length;
}

export function TodayQuestionDeck({
  onEdit,
  onStart,
  onSwipeActiveChange,
  questions,
  timeZone,
}: TodayQuestionDeckProps) {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const [activeIndex, setActiveIndex] = useState(0);
  const [cardSize, setCardSize] = useState({ height: 0, width: 0 });
  const translateX = useRef(new Animated.Value(0)).current;
  const cardOpacity = useRef(new Animated.Value(1)).current;
  const animating = useRef(false);

  useEffect(() => {
    setActiveIndex((current) => Math.min(current, Math.max(questions.length - 1, 0)));
  }, [questions.length]);

  useEffect(() => () => onSwipeActiveChange?.(false), [onSwipeActiveChange]);

  const settle = useCallback(() => {
    Animated.spring(translateX, {
      damping: 25,
      mass: 0.7,
      stiffness: 280,
      toValue: 0,
      useNativeDriver: true,
    }).start();
  }, [translateX]);

  const changeCard = useCallback((direction: Exclude<TodayQuestionDeckDirection, null>) => {
    if (animating.current || questions.length < 2) return;
    animating.current = true;
    const nextIndex = wrappedIndex(
      activeIndex + (direction === 'next' ? 1 : -1),
      questions.length,
    );
    const distance = Math.max(cardSize.width, 320) * (direction === 'next' ? -1 : 1);
    Animated.timing(translateX, {
      duration: 190,
      easing: Easing.out(Easing.cubic),
      toValue: distance,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) {
        translateX.setValue(0);
        cardOpacity.setValue(1);
        animating.current = false;
        return;
      }

      cardOpacity.setValue(0);
      translateX.setValue(0);
      setActiveIndex(nextIndex);
      Animated.sequence([
        Animated.delay(30),
        Animated.timing(cardOpacity, {
          duration: 110,
          easing: Easing.out(Easing.cubic),
          toValue: 1,
          useNativeDriver: true,
        }),
      ]).start(() => {
        animating.current = false;
      });
    });
  }, [activeIndex, cardOpacity, cardSize.width, questions.length, translateX]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          isTodayQuestionDeckSwipe(gesture.dx, gesture.dy),
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          isTodayQuestionDeckSwipe(gesture.dx, gesture.dy),
        onPanResponderGrant: () => {
          translateX.stopAnimation();
          onSwipeActiveChange?.(true);
        },
        onPanResponderMove: (_, gesture) => {
          translateX.setValue(gesture.dx);
        },
        onPanResponderRelease: (_, gesture) => {
          onSwipeActiveChange?.(false);
          const direction = todayQuestionDeckDirection(
            gesture.dx,
            gesture.vx,
            questions.length,
          );
          if (direction) changeCard(direction);
          else settle();
        },
        onPanResponderTerminate: () => {
          onSwipeActiveChange?.(false);
          settle();
        },
        onPanResponderTerminationRequest: () => false,
      }),
    [changeCard, onSwipeActiveChange, questions.length, settle, translateX],
  );

  if (questions.length === 0) return null;

  const activeQuestion = questions[activeIndex]!;
  const motionRange = Math.max(cardSize.width, 320);
  const cardLift = translateX.interpolate({
    extrapolate: 'clamp',
    inputRange: [-motionRange, 0, motionRange],
    outputRange: [-18, 0, -12],
  });
  const cardTilt = translateX.interpolate({
    extrapolate: 'clamp',
    inputRange: [-motionRange, 0, motionRange],
    outputRange: ['-2.6deg', '0deg', '2.6deg'],
  });
  const maxBackgroundLayers = MAX_VISIBLE_DECK_LAYERS - 1;
  const backgroundDepths = Array.from(
    { length: Math.min(maxBackgroundLayers, questions.length - 1) },
    (_, index) => index + 1,
  ).reverse();

  return (
    <View>
      <View style={styles.stack}>
        {cardSize.height > 0
          ? backgroundDepths.map((depth) => (
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                key={depth}
                pointerEvents="none"
                style={[
                  styles.backgroundCard,
                  {
                    borderColor: theme.colors.glassBorder,
                    borderRadius: theme.radii.lg,
                    height: cardSize.height,
                    opacity: depth === 1 ? 0.74 : 0.42,
                    top: depth * DECK_VERTICAL_LAYER_OFFSET,
                    transform: [{ translateX: depth * DECK_HORIZONTAL_LAYER_OFFSET }],
                    zIndex: 3 - depth,
                  },
                ]}
              />
            ))
          : null}

        <Animated.View
          {...panResponder.panHandlers}
          onLayout={(event) => {
            const { height, width } = event.nativeEvent.layout;
            setCardSize((current) =>
              current.height === height && current.width === width
                ? current
                : { height, width },
            );
          }}
          style={{
            opacity: cardOpacity,
            transform: [{ translateX }, { translateY: cardLift }, { rotate: cardTilt }],
            zIndex: 4,
          }}
        >
          <TodayQuestionCard
            compact
            onEdit={() => onEdit(activeQuestion)}
            onStart={() => onStart(activeQuestion)}
            question={activeQuestion}
            timeZone={timeZone}
          />
        </Animated.View>
      </View>

      {questions.length > 1 ? (
        <View style={styles.pagination}>
          <MysticText style={{ color: theme.colors.textMuted }} variant="caption">
            {t('home.todayQuestions.swipe')}
          </MysticText>
          <View style={styles.dots}>
            {questions.map((question, index) => (
              <View
                key={question.question_template.id}
                style={[
                  styles.dot,
                  {
                    backgroundColor:
                      index === activeIndex ? theme.colors.primarySoft : theme.colors.glassBorder,
                    width: index === activeIndex ? 14 : 5,
                  },
                ]}
              />
            ))}
          </View>
          <MysticText style={{ color: theme.colors.textMuted }} variant="caption">
            {activeIndex + 1} / {questions.length}
          </MysticText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  backgroundCard: {
    borderBottomWidth: 1,
    borderRightWidth: 1,
    left: 0,
    position: 'absolute',
    right: DECK_RIGHT_GUTTER,
  },
  dot: { borderRadius: 4, height: 5 },
  dots: { alignItems: 'center', flexDirection: 'row', gap: 5 },
  pagination: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingTop: 16,
  },
  stack: {
    paddingBottom: 12,
    paddingRight: DECK_RIGHT_GUTTER,
    position: 'relative',
  },
});
