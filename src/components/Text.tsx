import { ComponentProps, PropsWithChildren } from 'react';
import { StyleProp, Text as NativeText, TextStyle } from 'react-native';

import { useAppTheme } from '@/theme/useAppTheme';

type TextVariant = 'body' | 'title' | 'subtitle' | 'eyebrow' | 'muted';

type TextProps = PropsWithChildren<{
  variant?: TextVariant;
  style?: StyleProp<TextStyle>;
}> &
  Omit<ComponentProps<typeof NativeText>, 'style'>;

export function Text({ children, variant = 'body', style, ...props }: TextProps) {
  const { theme } = useAppTheme();
  const styles: Record<TextVariant | 'base', TextStyle> = {
    base: {
      color: theme.colors.textPrimary,
      fontSize: theme.typography.body,
      lineHeight: 24,
    },
    body: {
      color: theme.colors.textPrimary,
    },
    title: {
      fontSize: theme.typography.display,
      fontWeight: '700',
      lineHeight: 38,
    },
    subtitle: {
      fontSize: theme.typography.sectionTitle,
      fontWeight: '600',
      lineHeight: 28,
    },
    eyebrow: {
      color: theme.colors.accent,
      fontSize: theme.typography.caption,
      fontWeight: '700',
      letterSpacing: theme.typography.headingLetterSpacing,
      textTransform: 'uppercase',
    },
    muted: {
      color: theme.colors.textMuted,
    },
  };

  return (
    <NativeText {...props} style={[styles.base, styles[variant], style]}>
      {children}
    </NativeText>
  );
}
