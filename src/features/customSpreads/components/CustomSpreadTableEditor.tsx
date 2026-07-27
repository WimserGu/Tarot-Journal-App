import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { MysticText } from '@/components/mystic';
import { DraggableTableCard } from '@/features/draw/components/DraggableTableCard';
import { TarotTableSurface } from '@/features/draw/components/TarotTableSurface';
import type { TableBounds } from '@/features/draw/tablePlacement';
import { cardBoundsForPosition, snapCustomSpreadPlacement } from '../customSpreadLayout';
import type { CustomSpreadPositionInput } from '../customSpreadTypes';
import { SpreadPlacementFrame } from './SpreadPlacementFrame';

const PORTRAIT_BOUNDS = { width: 76, height: 130 };

export function CustomSpreadTableEditor({
  onChange,
  onEdit,
  onInteractionActiveChange,
  positions,
}: {
  onChange(positions: CustomSpreadPositionInput[]): void;
  onEdit(position: CustomSpreadPositionInput): void;
  onInteractionActiveChange?(active: boolean): void;
  positions: readonly CustomSpreadPositionInput[];
}) {
  const { t } = useTranslation();
  const [bounds, setBounds] = useState<TableBounds>({ width: 0, height: 0 });
  const nextZ = useMemo(
    () => Math.max(0, ...positions.map((position) => position.zIndex)) + 1,
    [positions],
  );
  const update = (changed: CustomSpreadPositionInput) =>
    onChange(
      positions.map((position) =>
        position.positionIndex === changed.positionIndex ? changed : position,
      ),
    );
  return (
    <View style={styles.container}>
      <MysticText variant="caption">{t('draw.customWizard.table.instructions')}</MysticText>
      <View
        onTouchCancel={() => onInteractionActiveChange?.(false)}
        onTouchEnd={() => onInteractionActiveChange?.(false)}
        onTouchStart={() => onInteractionActiveChange?.(true)}
        style={styles.table}
      >
        <TarotTableSurface
          empty={false}
          emptyMessage={null}
          immersive
          onLayout={(event) =>
            setBounds({
              width: event.nativeEvent.layout.width,
              height: event.nativeEvent.layout.height,
            })
          }
        >
          {bounds.width > 0
            ? positions.map((position) => {
                const cardBounds = cardBoundsForPosition(position.orientation, PORTRAIT_BOUNDS);
                return (
                  <DraggableTableCard
                    accessibilityLabel={t('draw.customWizard.table.accessibility', {
                      position: position.positionIndex,
                      title: position.title,
                    })}
                    cardBounds={cardBounds}
                    disabled={false}
                    dragZIndex={nextZ}
                    key={position.positionIndex}
                    onDragStateChange={onInteractionActiveChange}
                    onDragEnd={(placement) => {
                      const snapped = snapCustomSpreadPlacement(
                        position.positionIndex,
                        placement,
                        positions,
                      );
                      update({
                        ...position,
                        normalizedX: snapped.placement.x,
                        normalizedY: snapped.placement.y,
                        zIndex: nextZ,
                      });
                    }}
                    onTap={() => onEdit(position)}
                    placement={{
                      x: position.normalizedX,
                      y: position.normalizedY,
                      zIndex: position.zIndex,
                    }}
                    tableBounds={bounds}
                  >
                    <SpreadPlacementFrame index={position.positionIndex} title={position.title} />
                  </DraggableTableCard>
                );
              })
            : null}
        </TarotTableSurface>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  table: { height: 520 },
});
