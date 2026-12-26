import { Text } from 'react-native';

import usePageText from '@/components/ui/usePageText';

/** What a page says when there is no class, or nobody in it. */
export default function ClassMessage({ text: words, testID }: { text: string; testID?: string }) {
  const { text, theme } = usePageText();
  return (
    <Text testID={testID} style={text('body', 'normal', 15, theme.colors.onBackground, 22)}>
      {words}
    </Text>
  );
}
