import { useMemo } from 'react';
import { useTheme } from 'styled-components/native';

import BaseText, { BaseTextProps } from './BaseText';
import { useAppSelector } from '@/redux';
import { getSelectedLanguage } from '@/redux/slices';
import { fontFamilies, FontFamily, fontWeights } from '@/constants';

/** `heading` marks THIS use as a screen or section heading for screen readers.
 * Opt in: H2 is also used for counts, option text and numbers, which are not headings. */
export type H2Props = BaseTextProps & { heading?: boolean };

export default function H2({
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
}: H2Props) {
  const theme = useTheme();
  const selectedLanguage = useAppSelector(getSelectedLanguage);
  const textFontSize = useMemo(
    () => fontSize || theme.fontSizes.h2,
    [fontSize],
  );
  const textLineHeight = useMemo(
    () => lineHeight || theme.lineHeights.h2,
    [lineHeight],
  );
  const textFontFamily = useMemo(
    () =>
      fontFamily ||
      `${fontFamilies[selectedLanguage]}${
        fontWeights[fontWeight || theme.fontWeights.h2]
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
