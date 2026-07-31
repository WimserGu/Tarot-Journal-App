import { StyleSheet, View } from 'react-native';

import { useAppTheme } from './useAppTheme';

const STAR_POINTS = [
  ['12%', '10%', 3],
  ['79%', '7%', 2],
  ['91%', '25%', 3],
  ['23%', '34%', 2],
  ['68%', '48%', 3],
] as const;

const NEON_LINES = [
  { top: '14%', left: '8%', width: 72, rotate: '-14deg' },
  { top: '22%', right: '10%', width: 58, rotate: '18deg' },
  { bottom: '18%', left: '12%', width: 88, rotate: '8deg' },
  { bottom: '24%', right: '8%', width: 64, rotate: '-22deg' },
] as const;

const LEAF_POSITIONS = [
  { top: '8%', left: '-5%' },
  { bottom: '10%', right: '-8%' },
] as const;

export function ThemeDecoration({ topGlow = true }: { topGlow?: boolean }) {
  const { theme } = useAppTheme();
  const decorationOpacity = theme.effects.decorationOpacity;

  return (
    <View accessibilityElementsHidden pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[styles.backgroundTop, { backgroundColor: theme.decorativeStyle.topColor }]} />
      <View
        style={[styles.backgroundBottom, { backgroundColor: theme.decorativeStyle.bottomColor }]}
      />
      {topGlow ? (
        <View
          style={[
            styles.glow,
            {
              backgroundColor: theme.decorativeStyle.glowColor,
              opacity: Math.min(0.82, 0.42 + theme.effects.glowIntensity),
            },
          ]}
        />
      ) : null}
      <View
        style={[
          styles.fog,
          {
            backgroundColor: theme.decorativeStyle.mistColor,
            opacity: Math.max(0.08, decorationOpacity),
          },
        ]}
      />
      {theme.decorativeStyle.kind === 'cosmic' || theme.decorativeStyle.kind === 'lunar' ? (
        STAR_POINTS.map(([left, top, size]) => (
          <View
            key={`${left}-${top}-${size}`}
            style={[
              styles.star,
              {
                backgroundColor: theme.decorativeStyle.starColor,
                height: size,
                left,
                top,
                width: size,
              },
            ]}
          />
        ))
      ) : null}
      {theme.decorativeStyle.kind === 'botanical'
        ? LEAF_POSITIONS.map((position, index) => (
            <View
              key={`leaf-${index}`}
              style={[
                styles.leaf,
                position,
                {
                  backgroundColor: theme.decorativeStyle.glowColor,
                  borderColor: theme.colors.border,
                  opacity: decorationOpacity,
                },
              ]}
            />
          ))
        : null}
      {theme.decorativeStyle.kind === 'neon'
        ? NEON_LINES.map((line, index) => (
            <View
              key={`line-${index}`}
              style={[
                styles.neonLine,
                line,
                {
                  backgroundColor: index % 2 === 0 ? theme.colors.accent : theme.colors.accentSecondary,
                  opacity: decorationOpacity,
                },
              ]}
            />
          ))
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  backgroundBottom: { bottom: 0, height: '52%', left: 0, position: 'absolute', right: 0 },
  backgroundTop: { height: '62%', left: 0, position: 'absolute', right: 0, top: 0 },
  fog: {
    borderRadius: 240,
    height: 300,
    left: '-16%',
    position: 'absolute',
    top: '42%',
    transform: [{ rotate: '-12deg' }],
    width: '80%',
  },
  glow: {
    alignSelf: 'center',
    borderRadius: 240,
    height: 390,
    position: 'absolute',
    top: -230,
    width: 480,
  },
  leaf: {
    borderRadius: 120,
    borderWidth: 1,
    height: 180,
    position: 'absolute',
    transform: [{ rotate: '-18deg' }],
    width: 120,
  },
  neonLine: {
    borderRadius: 999,
    height: 1.5,
    position: 'absolute',
  },
  star: { borderRadius: 2, position: 'absolute' },
});
