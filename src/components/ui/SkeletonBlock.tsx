import { View } from 'react-native';
import { useTheme } from 'styled-components/native';

/** A grey block that stands where content will be while a page loads. */
export default function SkeletonBlock({
  width,
  height,
  tone = 'dark',
}: {
  width: number | `${number}%`;
  height: number;
  tone?: 'dark' | 'light';
}) {
  const theme = useTheme();
  return (
    <View
      style={{
        width,
        height,
        borderRadius: 6,
        backgroundColor:
          tone === 'dark' ? theme.colors.divider : theme.colors.surfaceVariant,
      }}
    />
  );
}
