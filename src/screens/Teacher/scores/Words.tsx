import { ReactNode } from 'react';
import { StyleProp, StyleSheet, Text, TextStyle } from 'react-native';

import { hasKhmer, khmerRoom } from '@/components/ui/khmerRoom';
import usePageText from '@/components/ui/usePageText';
import type { FontRole, FontWeight } from '@/constants';

import { scriptLanguage } from '../logic/people';

/**
 * A text in the type of its own language: a name or a question can be in
 * another language than the interface.
 */
export default function Words({
  children,
  language,
  role = 'body',
  weight = 'normal',
  size,
  line,
  color,
  style,
  numberOfLines,
  header,
}: {
  children: string;
  /** The language of the text when it is content. */
  language?: string;
  role?: FontRole;
  weight?: FontWeight;
  size: number;
  line?: number;
  color?: 'soft' | 'warning';
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  header?: boolean;
  testID?: string;
}): ReactNode {
  const { text, theme } = usePageText(scriptLanguage(children) ?? language);
  const tint =
    color === 'soft'
      ? theme.colors.onSurfaceVariant
      : color === 'warning'
        ? theme.colors.warningText
        : theme.colors.onBackground;
  const type = text(role, weight, size, tint, line);
  // A text that is cut hides what is outside its box, low Khmer signs too.
  const { fontSize, lineHeight } = StyleSheet.flatten(type) ?? {};
  const room =
    numberOfLines && fontSize && hasKhmer(children)
      ? khmerRoom(fontSize, lineHeight, numberOfLines)
      : undefined;
  return (
    <Text
      accessibilityRole={header ? 'header' : undefined}
      numberOfLines={numberOfLines}
      style={[type, style, room]}>
      {children}
    </Text>
  );
}
