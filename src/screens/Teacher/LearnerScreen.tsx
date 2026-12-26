import { View } from 'react-native';
import { useTheme } from 'styled-components/native';

export default function LearnerScreen() {
  const theme = useTheme();
  return (
    <View
      testID="teacher-learner"
      style={{ flex: 1, backgroundColor: theme.colors.background }}
    />
  );
}
