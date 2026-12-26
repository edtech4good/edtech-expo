import { Pressable, Text } from 'react-native';

import usePageText from '@/components/ui/usePageText';

/** A text that does something ("See all 8", "Retry"), on a 48 high target. */
export default function TextLink({
  label,
  onPress,
  accessibilityLabel,
  testID,
}: {
  label: string;
  onPress: () => void;
  /** When the words on screen are not enough on their own. */
  accessibilityLabel?: string;
  testID?: string;
}) {
  const { text, theme } = usePageText();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      style={{ minHeight: 48, minWidth: 48, justifyContent: 'center', flexShrink: 1 }}>
      <Text style={text('body', 'semi', 14, theme.colors.primary, 20)}>{label}</Text>
    </Pressable>
  );
}
