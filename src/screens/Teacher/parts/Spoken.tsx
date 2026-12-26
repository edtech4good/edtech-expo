import { ReactNode } from 'react';
import { Platform, StyleProp, Text, View, ViewStyle } from 'react-native';

import { HIDE_FROM_SCREEN_READERS, VISUALLY_HIDDEN } from '@/components/ui/a11yHidden';

/**
 * Something that is not a control, read by a screen reader as one sentence
 * whatever it shows. A phone takes the label of the group; a browser ignores
 * a label there, so on web the shown texts are hidden from it and the
 * sentence is in a text nobody sees.
 */
export default function Spoken({
  sentence,
  style,
  children,
  testID,
}: {
  sentence: string;
  /** The layout of what is shown. */
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
  testID?: string;
}) {
  if (Platform.OS !== 'web') {
    return (
      <View testID={testID} accessible accessibilityLabel={sentence} style={style}>
        {children}
      </View>
    );
  }
  return (
    <View testID={testID}>
      <View {...HIDE_FROM_SCREEN_READERS} style={style}>
        {children}
      </View>
      <Text style={VISUALLY_HIDDEN}>{sentence}</Text>
    </View>
  );
}
