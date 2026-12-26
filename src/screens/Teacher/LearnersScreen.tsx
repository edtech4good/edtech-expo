import { View } from 'react-native';
import { useTheme } from 'styled-components/native';

export default function LearnersScreen() {
  const theme = useTheme();
  return (
    <View
      testID="teacher-learners"
      style={{ flex: 1, backgroundColor: theme.colors.background }}
    />
  );
}
