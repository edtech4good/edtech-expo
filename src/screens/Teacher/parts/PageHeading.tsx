import { Text, View } from 'react-native';

import usePageText from '@/components/ui/usePageText';

import { useSmallSize } from './sizes';
import TextLink from './TextLink';

/**
 * The heading of a part of a page, with an optional link or short text on the
 * right.
 */
export default function PageHeading({
  title,
  titleLanguage,
  link,
  note,
  testID,
}: {
  title: string;
  /** The language of a content name used as heading (a curriculum's). */
  titleLanguage?: string;
  link?: { label: string; onPress: () => void; accessibilityLabel?: string };
  note?: string;
  testID?: string;
}) {
  const { text: titleText } = usePageText(titleLanguage);
  const { text, theme } = usePageText();
  const small = useSmallSize();
  return (
    <View
      testID={testID}
      style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 }}>
      <Text
        accessibilityRole="header"
        style={[
          titleText('display', 'bold', 18, theme.colors.onBackground, 23),
          { flexGrow: 1, flexShrink: 1 },
        ]}>
        {title}
      </Text>
      {!!note && (
        <Text
          style={[
            text('body', 'normal', small, theme.colors.onSurfaceVariant, 18),
            { flexShrink: 1 },
          ]}>
          {note}
        </Text>
      )}
      {link && <TextLink {...link} />}
    </View>
  );
}
