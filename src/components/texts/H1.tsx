import { useMemo } from 'react';
import { useTheme } from 'styled-components/native';

import BaseText, { BaseTextProps } from './BaseText';
import { useAppSelector } from '@/redux';
import { getSelectedLanguage } from '@/redux/slices';
import { fontFamilies, FontFamily, fontWeights } from '@/constants';

/** `heading` marks THIS use as a screen or section heading for screen readers.
 * Opt in: H1 is also used for counts, option text and numbers, which are not headings. */
export type H1Props = BaseTextProps & { heading?: boolean };

export default function H1({
  alignSelf,
  color,
  children,
  disabled = false,
  fontFamily,
  fontSize,
  fontWeight,
  heading = false,
  lineHeight,
  numberOfLines,
  style,
  textAlign,
  onPress = undefined,
}: H1Props) {
  const theme = useTheme();
  const selectedLanguage = useAppSelector(getSelectedLanguage);
  const textFontSize = useMemo(
    () => fontSize || theme.fontSizes.h1,
    [fontSize],
  );
  const textLineHeight = useMemo(
    () => lineHeight || theme.lineHeights.h1,
    [lineHeight],
  );
  const textFontFamily = useMemo(
    () =>
      fontFamily ||
      `${fontFamilies[selectedLanguage]}${
        fontWeights[fontWeight || theme.fontWeights.h1]
      }`,
    [selectedLanguage, fontWeight, fontFamily],
  );

  return (
    <BaseText
      fontSize={textFontSize}
      color={color}
      disabled={disabled}
      alignSelf={alignSelf}
      textAlign={textAlign}
      numberOfLines={numberOfLines}
      lineHeight={textLineHeight}
      accessibilityRole={heading ? 'header' : undefined}
      fontFamily={textFontFamily as FontFamily}
      style={style}
      onPress={onPress}>
      {children}
    </BaseText>
  );
}
