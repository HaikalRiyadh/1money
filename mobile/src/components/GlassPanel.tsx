import React, { type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import type { GlassPreference } from '../db/database';
import { withAlpha, type ThemeTokens } from '../utils/theme';

interface Props {
  theme: ThemeTokens;
  glass: GlassPreference;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  elevated?: boolean;
}

export default function GlassPanel({
  theme,
  glass,
  children,
  style,
  contentStyle,
  elevated = false,
}: Props) {
  const surfaceAlpha =
    theme.mode === 'dark'
      ? Math.min(0.92, Math.max(0.45, glass.opacity * 0.95))
      : Math.min(0.94, Math.max(0.32, glass.opacity));
  const bg =
    theme.mode === 'dark'
      ? withAlpha(theme.panel, surfaceAlpha)
      : withAlpha(glass.tint || theme.panel, surfaceAlpha);

  return (
    <View
      style={[
        styles.wrapper,
        {
          borderColor: theme.border,
          borderTopColor: theme.edgeHighlight,
        },
        elevated && styles.shadow,
        style,
      ]}
    >
      <BlurView
        intensity={Math.max(0, Math.min(100, glass.blur))}
        tint={theme.blurTint}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={[
          styles.inner,
          { backgroundColor: bg },
          contentStyle,
        ]}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
  },
  inner: {
    padding: 18,
  },
  shadow: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 4,
  },
});
