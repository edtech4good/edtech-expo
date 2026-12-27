import React, { ReactNode, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  GestureResponderEvent,
  Pressable,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import styled, { useTheme } from 'styled-components/native';

import { useAppSelector } from '@/redux';
import { getSelectedLanguage } from '@/redux/slices';
import { useTypeRole } from '@/services';
import { khmerRoom } from './khmerRoom';

export type AppButtonVariant =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'destructive';
export type AppButtonSize = 'lg' | 'md' | 'sm';

export interface AppButtonProps {
  variant?: AppButtonVariant;
  size?: AppButtonSize;
  label: string;
  onPress?: (event: GestureResponderEvent) => void;
  disabled?: boolean;
  loading?: boolean;
  /** Shown instead of `label` while `loading` is true. Omit to show only the spinner. */
  loadingLabel?: string;
  /** Leading icon, hidden while loading. */
  icon?: ReactNode;
  fullWidth?: boolean;
  /** A long label takes a second line in any language. */
  wrap?: boolean;
  accessibilityLabel?: string;
  testID?: string;
}

// Heights, font sizes, corner radius, outline width and glow are the theme's
// (`theme.button`).
const HORIZONTAL_PADDING: Record<AppButtonSize, number> = {
  lg: 24,
  md: 20,
  sm: 16,
};
const PRESS_EASING = Easing.bezier(0.22, 1, 0.36, 1);
const PRESS_DURATION = 180;

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface ShapeProps {
  $height: number;
  $radius: number;
  $paddingHorizontal: number;
  $backgroundColor: string;
  $borderColor: string;
  $borderWidth: number;
  $shadowColor?: string;
  $fullWidth: boolean;
  $opacity: number;
}

const ButtonShape = styled(AnimatedPressable)<ShapeProps>`
  min-height: ${p => p.$height}px;
  min-width: ${p => p.$height}px;
  padding-horizontal: ${p => p.$paddingHorizontal}px;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  align-self: ${p => (p.$fullWidth ? 'stretch' : 'flex-start')};
  border-radius: ${p => p.$radius}px;
  background-color: ${p => p.$backgroundColor};
  border-width: ${p => p.$borderWidth}px;
  border-color: ${p => p.$borderColor};
  opacity: ${p => p.$opacity};
  ${p =>
    p.$shadowColor
      ? `shadow-color: ${p.$shadowColor};
         shadow-offset: 0px 8px;
         shadow-opacity: 1;
         shadow-radius: 20px;
         elevation: 6;`
      : ''}
`;

const Label = styled.Text<{
  $color: string;
  $fontFamily: string;
  $fontSize: number;
  $lineHeight: number;
}>`
  color: ${p => p.$color};
  font-family: ${p => p.$fontFamily};
  font-size: ${p => p.$fontSize}px;
  line-height: ${p => p.$lineHeight}px;
`;

interface Palette {
  backgroundColor: string;
  pressedBackgroundColor: string;
  borderColor: string;
  borderWidth: number;
  textColor: string;
  shadowColor?: string;
}

export default function AppButton({
  variant = 'primary',
  size = 'lg',
  label,
  onPress,
  disabled = false,
  loading = false,
  loadingLabel,
  icon,
  fullWidth = false,
  wrap = false,
  accessibilityLabel,
  testID,
}: AppButtonProps) {
  const theme = useTheme();
  const isKhmer = useAppSelector(getSelectedLanguage) === 'km';
  // 'button' role (design v2.1 Khmer type scale): 600 weight. AppButton takes
  // its lg/md/sm sizes from `theme.button` and borrows this role's family and
  // locale-correct leading ratio, so Khmer labels get Khmer line height at
  // every size.
  const buttonRole = useTypeRole('button');
  const lineHeightRatio = buttonRole.lineHeight / buttonRole.fontSize;
  const fontFamily = buttonRole.fontFamily;
  const scale = useSharedValue(1);
  const [isPressed, setIsPressed] = useState(false);

  const isInteractive = !disabled && !loading;

  const palette: Palette = useMemo(() => {
    if (disabled) {
      return {
        backgroundColor: theme.colors.divider,
        pressedBackgroundColor: theme.colors.divider,
        borderColor: 'transparent',
        borderWidth: 0,
        textColor: theme.colors.placeholder,
      };
    }
    switch (variant) {
      case 'secondary':
        return {
          backgroundColor: 'transparent',
          pressedBackgroundColor: theme.colors.primaryLight,
          borderColor: theme.colors.primary,
          borderWidth: theme.button.outlineWidth,
          textColor: theme.colors.primary,
        };
      case 'tertiary':
        return {
          backgroundColor: 'transparent',
          pressedBackgroundColor: theme.colors.primaryLight,
          borderColor: 'transparent',
          borderWidth: 0,
          textColor: theme.colors.primary,
        };
      case 'destructive':
        return {
          backgroundColor: theme.colors.error,
          pressedBackgroundColor: theme.colors.error,
          borderColor: 'transparent',
          borderWidth: 0,
          textColor: theme.colors.onPrimary,
          shadowColor: theme.button.glow
            ? `${theme.colors.error}40`
            : undefined,
        };
      case 'primary':
      default:
        return {
          backgroundColor: theme.colors.primary,
          pressedBackgroundColor: theme.colors.primaryPressed,
          borderColor: 'transparent',
          borderWidth: 0,
          textColor: theme.colors.onPrimary,
          shadowColor: theme.button.glow ? theme.shadows.glow : undefined,
        };
    }
  }, [variant, disabled, theme]);

  const height = theme.button.height[size];
  // sm is the only size that can sit under the hit target (the theme's md
  // height, never under 44pt); hitSlop pads it back out.
  const slop = Math.max(0, (theme.button.height.md - height) / 2);
  const hitSlop =
    size === 'sm' && slop > 0
      ? { top: slop, bottom: slop, left: slop, right: slop }
      : undefined;
  // Khmer floor: never below 13px (all sizes already clear it).
  const fontSize = Math.max(theme.button.fontSize[size], 13);
  const lineHeight = Math.round(fontSize * lineHeightRatio);
  const paddingHorizontal = HORIZONTAL_PADDING[size];

  const backgroundColor =
    isPressed && isInteractive
      ? palette.pressedBackgroundColor
      : palette.backgroundColor;
  // Destructive has no distinct pressed color token, so it darkens via opacity instead.
  const opacity =
    isPressed && isInteractive && variant === 'destructive' ? 0.9 : 1;
  const shadowColor = isInteractive ? palette.shadowColor : undefined;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    if (!isInteractive) return;
    setIsPressed(true);
    scale.value = withTiming(0.97, {
      duration: PRESS_DURATION,
      easing: PRESS_EASING,
    });
  };

  const handlePressOut = () => {
    if (!isInteractive) return;
    setIsPressed(false);
    scale.value = withTiming(1, {
      duration: PRESS_DURATION,
      easing: PRESS_EASING,
    });
  };

  const showLabel = !loading || Boolean(loadingLabel);

  return (
    <ButtonShape
      onPress={isInteractive ? onPress : undefined}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={!isInteractive}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !isInteractive, busy: loading }}
      testID={testID}
      $height={height}
      $radius={theme.button.radius}
      $paddingHorizontal={paddingHorizontal}
      $backgroundColor={backgroundColor}
      $borderColor={palette.borderColor}
      $borderWidth={palette.borderWidth}
      $shadowColor={shadowColor}
      $fullWidth={fullWidth}
      $opacity={opacity}
      style={animatedStyle}>
      {loading ? (
        <ActivityIndicator
          color={palette.textColor}
          style={showLabel ? { marginRight: 8 } : undefined}
        />
      ) : (
        icon && <View style={{ marginRight: 8 }}>{icon}</View>
      )}
      {showLabel && (
        <Label
          $color={palette.textColor}
          $fontFamily={fontFamily}
          $fontSize={fontSize}
          $lineHeight={lineHeight}
          // Khmer labels can run long (side-by-side PracticeFooter buttons
          // especially) — allow a second line to wrap instead of
          // truncating now that the button has a min-height to grow into.
          // English keeps its single-line look.
          numberOfLines={isKhmer || wrap ? 2 : 1}
          style={
            wrap
              ? [
                  isKhmer ? khmerRoom(fontSize, lineHeight, 2) : undefined,
                  { flexShrink: 1, textAlign: 'center', marginVertical: 6 },
                ]
              : isKhmer
                ? khmerRoom(fontSize, lineHeight, 2)
                : undefined
          }>
          {loading ? loadingLabel : label}
        </Label>
      )}
    </ButtonShape>
  );
}
