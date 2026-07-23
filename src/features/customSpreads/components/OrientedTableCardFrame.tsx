import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

import type { CustomSpreadPositionOrientation } from '@/domain/types';
import { CARD_TABLE_HEIGHT, CARD_TABLE_WIDTH } from '@/features/draw/components/CardArtwork';

export function OrientedTableCardFrame({
  children,
  orientation,
}: PropsWithChildren<{ orientation: CustomSpreadPositionOrientation }>) {
  return (
    <View style={styles.frame}>
      <View style={[styles.card, orientation === 'landscape' ? styles.landscape : null]}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { height: CARD_TABLE_HEIGHT, width: CARD_TABLE_WIDTH },
  frame: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  landscape: { transform: [{ rotate: '90deg' }] },
});
