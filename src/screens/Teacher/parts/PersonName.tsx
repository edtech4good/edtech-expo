import { StyleProp, StyleSheet, Text, TextStyle, View } from 'react-native';

import { hasKhmer, khmerRoom } from '@/components/ui/khmerRoom';
import usePageText from '@/components/ui/usePageText';

import { scriptLanguage } from '../logic/people';
import { useSmallSize } from './sizes';

/**
 * A learner's name in a list (logic/people listNames): the name in the type the
 * row gives it, and after it, when there is one, the username in small soft
 * type, beside the name or below it. With `numberOfLines` (a table's narrow
 * column) the username takes one of those lines. It says nothing of its own:
 * the row's sentence does, with cardLabel(name, username, …).
 */
export default function PersonName({
  name,
  username,
  style,
  numberOfLines,
  testID,
}: {
  name: string;
  username: string | null;
  /** The name's type (usePageText(scriptLanguage(name))). */
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  testID?: string;
}) {
  const { text, theme } = usePageText(scriptLanguage(username ?? ''));
  const small = useSmallSize();
  const soft = text('body', 'normal', small, theme.colors.onSurfaceVariant, 18);
  const nameLines =
    numberOfLines && username ? Math.max(1, numberOfLines - 1) : numberOfLines;
  // A long name or username breaks instead of leaving the row: on the web a
  // text in a row is otherwise never narrower than its longest word.
  const within = { flexShrink: 1, maxWidth: '100%' } as const;
  // A text that is cut hides what is outside its box, low Khmer signs too.
  const room = (value: string, type: StyleProp<TextStyle>, lines?: number) => {
    const { fontSize, lineHeight } = StyleSheet.flatten(type) ?? {};
    return lines && fontSize && hasKhmer(value)
      ? khmerRoom(fontSize, lineHeight, lines)
      : undefined;
  };
  return (
    <View
      testID={testID}
      style={
        numberOfLines
          ? { minWidth: 0 }
          : { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 }
      }>
      <Text
        numberOfLines={nameLines}
        style={[style, within, room(name, style, nameLines)]}>
        {name}
      </Text>
      {username ? (
        <Text
          numberOfLines={numberOfLines ? 1 : undefined}
          style={[soft, within, room(username, soft, numberOfLines ? 1 : undefined)]}>
          {username}
        </Text>
      ) : null}
    </View>
  );
}
