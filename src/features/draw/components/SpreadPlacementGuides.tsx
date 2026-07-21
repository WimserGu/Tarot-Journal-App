import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '@/theme/useAppTheme';
import type { NormalizedTablePlacement } from '../drawTypes';
import {
  pixelPlacement,
  unoccupiedPresetTablePlacements,
  type CardBounds,
  type TableBounds,
} from '../tablePlacement';

export function SpreadPlacementGuides({
  cardBounds,
  occupiedCount,
  spreadId,
  tableBounds,
}: {
  cardBounds: CardBounds;
  occupiedCount: number;
  spreadId: string;
  tableBounds: TableBounds;
}) {
  const { theme } = useAppTheme();
  const placements = unoccupiedPresetTablePlacements(spreadId, occupiedCount);

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
    >
      {placements.map((placement: NormalizedTablePlacement, index) => {
        const position = pixelPlacement(placement, tableBounds, cardBounds);
        return (
          <View
            key={`${spreadId}:${occupiedCount + index}`}
            style={[
              styles.guide,
              {
                borderColor: theme.colors.primarySoft,
                borderRadius: theme.radii.sm,
                height: cardBounds.height,
                left: position.left,
                top: position.top,
                width: cardBounds.width,
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  guide: {
    backgroundColor: 'transparent',
    borderStyle: 'dashed',
    borderWidth: 1.5,
    opacity: 0.62,
    position: 'absolute',
  },
});
