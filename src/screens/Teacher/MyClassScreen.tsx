import { View } from 'react-native';
import { useTheme } from 'styled-components/native';

export default function MyClassScreen() {
  const theme = useTheme();
  return (
    <View
      testID="teacher-my-class"
      style={{ flex: 1, backgroundColor: theme.colors.background }}
    />
  );
}
