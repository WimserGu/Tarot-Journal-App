import {
  createContext,
  PropsWithChildren,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  type GestureResponderEvent,
  LayoutChangeEvent,
  PanResponder,
  StyleSheet,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { MysticText as Text } from '@/components/mystic';
import { useAppTheme } from '@/theme/useAppTheme';
import type { WindowTableBounds } from '../tablePlacement';
import {
  IDENTITY_TABLE_VIEWPORT,
  pinchDistance,
  pinchFocalPoint,
  scaleFromPinch,
  type TableViewportTransform,
  viewportForPinch,
} from '../tableZoom';

const TableScaleContext = createContext(1);

export function useTarotTableScale(): number {
  return useContext(TableScaleContext);
}

export function TarotTableSurface({
  children,
  empty,
  emptyMessage,
  immersive = false,
  onLayout,
  onViewportChange,
  onWindowBoundsChange,
  resetViewportKey = 0,
}: PropsWithChildren<{
  empty: boolean;
  emptyMessage?: string | null;
  immersive?: boolean;
  onLayout?: (event: LayoutChangeEvent) => void;
  onViewportChange?: (viewport: TableViewportTransform) => void;
  onWindowBoundsChange?: (bounds: WindowTableBounds) => void;
  resetViewportKey?: number;
}>) {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const resolvedEmptyMessage =
    emptyMessage === undefined ? t('draw.table.empty') : emptyMessage;
  const surfaceRef = useRef<View>(null);
  const [viewport, setViewport] = useState(IDENTITY_TABLE_VIEWPORT);
  const viewportRef = useRef(IDENTITY_TABLE_VIEWPORT);
  const windowBoundsRef = useRef<WindowTableBounds | null>(null);
  const emptyRef = useRef(empty);
  const pinchStartDistance = useRef<number | null>(null);
  const pinchStartScale = useRef(1);
  const pinchStartFocalPoint = useRef<{ x: number; y: number } | null>(null);
  const pinchStartViewport = useRef(IDENTITY_TABLE_VIEWPORT);
  const onViewportChangeRef = useRef(onViewportChange);
  const lastTapAt = useRef(0);
  const singleTouch = useRef<{
    moved: boolean;
    startedAt: number;
    x: number;
    y: number;
  } | null>(null);
  useEffect(() => {
    onViewportChangeRef.current = onViewportChange;
  }, [onViewportChange]);
  useEffect(() => {
    emptyRef.current = empty;
    if (!empty) return;
    viewportRef.current = IDENTITY_TABLE_VIEWPORT;
    setViewport(IDENTITY_TABLE_VIEWPORT);
    onViewportChangeRef.current?.(IDENTITY_TABLE_VIEWPORT);
  }, [empty]);
  useEffect(() => {
    viewportRef.current = IDENTITY_TABLE_VIEWPORT;
    setViewport(IDENTITY_TABLE_VIEWPORT);
    onViewportChangeRef.current?.(IDENTITY_TABLE_VIEWPORT);
  }, [resetViewportKey]);
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponderCapture: (event) =>
          !emptyRef.current && event.nativeEvent.touches.length >= 2,
        onMoveShouldSetPanResponderCapture: (event) =>
          !emptyRef.current && event.nativeEvent.touches.length >= 2,
        onPanResponderGrant: (event) => {
          const points = event.nativeEvent.touches.map((touch) => ({
            x: touch.pageX,
            y: touch.pageY,
          }));
          const focalPoint = pinchFocalPoint(points);
          const bounds = windowBoundsRef.current;
          pinchStartDistance.current = pinchDistance(points);
          pinchStartScale.current = viewportRef.current.scale;
          pinchStartViewport.current = viewportRef.current;
          pinchStartFocalPoint.current =
            focalPoint && bounds
              ? { x: focalPoint.x - bounds.x, y: focalPoint.y - bounds.y }
              : null;
        },
        onPanResponderMove: (event) => {
          const initialDistance = pinchStartDistance.current;
          const initialFocalPoint = pinchStartFocalPoint.current;
          const bounds = windowBoundsRef.current;
          const points = event.nativeEvent.touches.map((touch) => ({
            x: touch.pageX,
            y: touch.pageY,
          }));
          const currentDistance = pinchDistance(points);
          const currentWindowFocalPoint = pinchFocalPoint(points);
          if (
            initialDistance === null ||
            initialFocalPoint === null ||
            currentDistance === null ||
            currentWindowFocalPoint === null ||
            bounds === null
          )
            return;
          const nextScale = scaleFromPinch(
            pinchStartScale.current,
            initialDistance,
            currentDistance,
          );
          const nextViewport = viewportForPinch(
            pinchStartViewport.current,
            initialFocalPoint,
            {
              x: currentWindowFocalPoint.x - bounds.x,
              y: currentWindowFocalPoint.y - bounds.y,
            },
            nextScale,
          );
          viewportRef.current = nextViewport;
          setViewport(nextViewport);
          onViewportChangeRef.current?.(nextViewport);
        },
        onPanResponderRelease: () => {
          pinchStartDistance.current = null;
          pinchStartFocalPoint.current = null;
        },
        onPanResponderTerminate: () => {
          pinchStartDistance.current = null;
          pinchStartFocalPoint.current = null;
        },
      }),
    [],
  );
  const handleLayout = (event: LayoutChangeEvent) => {
    onLayout?.(event);
    surfaceRef.current?.measureInWindow((x, y, width, height) => {
      const bounds = { x, y, width, height };
      windowBoundsRef.current = bounds;
      onWindowBoundsChange?.(bounds);
    });
  };
  const resetViewport = () => {
    viewportRef.current = IDENTITY_TABLE_VIEWPORT;
    setViewport(IDENTITY_TABLE_VIEWPORT);
    onViewportChangeRef.current?.(IDENTITY_TABLE_VIEWPORT);
  };
  const handleTouchStart = (event: GestureResponderEvent) => {
    if (!immersive) {
      singleTouch.current = null;
      return;
    }
    const touch = event.nativeEvent.touches[0];
    singleTouch.current =
      event.nativeEvent.touches.length === 1 && touch
        ? {
            moved: false,
            startedAt: Date.now(),
            x: touch.pageX,
            y: touch.pageY,
          }
        : null;
  };
  const handleTouchMove = (event: GestureResponderEvent) => {
    const tracked = singleTouch.current;
    const touch = event.nativeEvent.touches[0];
    if (!tracked || !touch) return;
    if (Math.hypot(touch.pageX - tracked.x, touch.pageY - tracked.y) > 8) {
      tracked.moved = true;
    }
  };
  const handleTouchEnd = () => {
    const tracked = singleTouch.current;
    singleTouch.current = null;
    if (!tracked || tracked.moved || Date.now() - tracked.startedAt > 260) return;
    const now = Date.now();
    if (now - lastTapAt.current <= 300) {
      lastTapAt.current = 0;
      resetViewport();
      return;
    }
    lastTapAt.current = now;
  };
  return (
    <View
      accessibilityLabel="Tarot table"
      accessibilityHint="Use two fingers to pinch and resize the cards on the table"
      onLayout={handleLayout}
      onTouchEnd={handleTouchEnd}
      onTouchMove={handleTouchMove}
      onTouchStart={handleTouchStart}
      ref={surfaceRef}
      style={[
        styles.surface,
        {
          backgroundColor: immersive ? theme.colors.backgroundDeep : theme.colors.backgroundMid,
          borderColor: theme.colors.glassBorder,
          borderRadius: theme.radii.lg,
        },
      ]}
      {...panResponder.panHandlers}
    >
      {immersive ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        >
          <View
            style={[styles.tableGlow, { backgroundColor: theme.colors.backgroundSoft }]}
          />
          <View style={[styles.tableFog, { backgroundColor: theme.colors.glassSubtle }]} />
          {TABLE_STARS.map(([left, top, size]) => (
            <View
              key={`${left}-${top}`}
              style={[
                styles.tableStar,
                {
                  backgroundColor: theme.colors.star,
                  height: size,
                  left,
                  top,
                  width: size,
                },
              ]}
            />
          ))}
        </View>
      ) : null}
      {empty && resolvedEmptyMessage ? (
        <View style={styles.empty}>
          <Text variant="muted" style={styles.placeholder}>
            {resolvedEmptyMessage}
          </Text>
        </View>
      ) : null}
      <TableScaleContext.Provider value={viewport.scale}>
        <View
          style={[
            styles.cards,
            {
              transform: [
                { translateX: viewport.translation.x },
                { translateY: viewport.translation.y },
              ],
            },
          ]}
        >
          <View
            style={[
              styles.cards,
              {
                transform: [{ scale: viewport.scale }],
                transformOrigin: `${viewport.origin.x}px ${viewport.origin.y}px 0px`,
              },
            ]}
          >
            {children}
          </View>
        </View>
      </TableScaleContext.Provider>
    </View>
  );
}

const TABLE_STARS = [
  ['9%', '14%', 2],
  ['22%', '72%', 3],
  ['48%', '21%', 2],
  ['69%', '82%', 2],
  ['87%', '33%', 3],
  ['93%', '69%', 2],
] as const;

const styles = StyleSheet.create({
  cards: {
    ...StyleSheet.absoluteFillObject,
  },
  empty: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  placeholder: {
    textAlign: 'center',
  },
  surface: {
    borderWidth: 1,
    flex: 1,
    minHeight: 360,
    overflow: 'hidden',
    overscrollBehavior: 'none',
    touchAction: 'none',
  },
  tableFog: {
    borderRadius: 240,
    bottom: '-24%',
    height: '58%',
    left: '-12%',
    position: 'absolute',
    transform: [{ rotate: '-9deg' }],
    width: '78%',
  },
  tableGlow: {
    borderRadius: 260,
    height: '72%',
    opacity: 0.18,
    position: 'absolute',
    right: '-30%',
    top: '-26%',
    width: '86%',
  },
  tableStar: {
    borderRadius: 2,
    opacity: 0.64,
    position: 'absolute',
  },
});
