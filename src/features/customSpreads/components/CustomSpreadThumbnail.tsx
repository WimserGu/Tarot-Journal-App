import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAppTheme } from '@/theme/useAppTheme';
import type { CustomSpreadPositionInput } from '../customSpreadTypes';
import { customSpreadPixelPlacement } from '../customSpreadLayout';

export function CustomSpreadThumbnail({
  compact = false,
  positions,
  height = 150,
}: {
  compact?: boolean;
  positions: readonly CustomSpreadPositionInput[];
  height?: number;
}) {
  const { theme } = useAppTheme();
  const [width, setWidth] = useState(0);
  const portrait = compact ? { width: 13, height: 22 } : { width: 24, height: 41 };
  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[
        styles.canvas,
        {
          backgroundColor: compact ? theme.colors.glassSubtle : theme.colors.backgroundDeep,
          borderColor: compact ? theme.colors.divider : theme.colors.glassBorder,
          height,
        },
      ]}
    >
      {compact ? (
        <View
          pointerEvents="none"
          style={[styles.glow, { backgroundColor: theme.gradients.glow[0] }]}
        />
      ) : null}
      {width > 0
        ? [...positions]
            .sort((a, b) => a.zIndex - b.zIndex)
            .map((position) => {
              const pixel = customSpreadPixelPlacement(position, { width, height }, portrait);
              return (
                <View
                  key={`${position.positionIndex}-${position.id ?? ''}`}
                  style={{
                    alignItems: 'center', backgroundColor: compact ? theme.colors.glassSubtle : theme.colors.glassElevated,
                    borderColor: compact ? theme.colors.warm : theme.colors.primarySoft,
                    borderRadius: compact ? 2 : 3, borderWidth: 1,
                    height: pixel.bounds.height, justifyContent: 'center', left: pixel.left,
                    opacity: compact ? 0.76 : 1,
                    position: 'absolute', top: pixel.top, width: pixel.bounds.width,
                    zIndex: position.zIndex,
                  }}
                >
                  <View style={[compact ? styles.compactDot : styles.dot, { backgroundColor: compact ? theme.colors.warm : theme.colors.moonlight }]} />
                </View>
              );
            })
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: { borderRadius: 12, borderWidth: 1, overflow: 'hidden', width: '100%' },
  compactDot: { borderRadius: 2, height: 3, width: 3 },
  dot: { borderRadius: 3, height: 5, width: 5 },
  glow: { borderRadius: 80, height: 90, opacity: 0.3, position: 'absolute', right: -28, top: -34, width: 100 },
});
