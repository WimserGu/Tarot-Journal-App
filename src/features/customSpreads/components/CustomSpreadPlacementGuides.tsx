import { StyleSheet, View } from 'react-native';

import type { CustomSpreadSnapshotPosition } from '@/domain/types';
import { CARD_TABLE_HEIGHT, CARD_TABLE_WIDTH } from '@/features/draw/components/CardArtwork';
import type { TableBounds } from '@/features/draw/tablePlacement';
import { useAppTheme } from '@/theme/useAppTheme';
import { customSpreadPixelPlacement } from '../customSpreadLayout';

export function CustomSpreadPlacementGuides({
  occupiedCount,
  positions,
  tableBounds,
}: {
  occupiedCount: number;
  positions: readonly CustomSpreadSnapshotPosition[];
  tableBounds: TableBounds;
}) {
  const { theme } = useAppTheme();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      pointerEvents="none" style={StyleSheet.absoluteFill}>
      {[...positions]
        .sort((first, second) => first.positionIndex - second.positionIndex)
        .slice(occupiedCount)
        .map((position, index) => {
          const pixel = customSpreadPixelPlacement(position, tableBounds, {
            width: CARD_TABLE_WIDTH,
            height: CARD_TABLE_HEIGHT,
          });
          return <View key={position.sourcePositionId} style={[styles.guide, {
            borderColor: index === 0 ? theme.colors.primarySoft : theme.colors.glassBorder,
            borderRadius: theme.radii.sm,
            height: pixel.bounds.height,
            left: pixel.left,
            opacity: index === 0 ? 0.85 : 0.5,
            top: pixel.top,
            width: pixel.bounds.width,
          }]} />;
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  guide: { backgroundColor: 'transparent', borderStyle: 'dashed', borderWidth: 1.5, position: 'absolute' },
});
