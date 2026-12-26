import { View } from 'react-native';
import { useTheme } from 'styled-components/native';

export default function ScoresScreen() {
  const theme = useTheme();
  return (
    <View
      testID="teacher-scores"
      style={{ flex: 1, backgroundColor: theme.colors.background }}
    />
  );
}
