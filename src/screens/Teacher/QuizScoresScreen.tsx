import { View } from 'react-native';
import { useTheme } from 'styled-components/native';

/** A lesson's quiz results, or those of a module's own quiz. */
export default function QuizScoresScreen(_props: {
  kind: 'lesson' | 'module';
}) {
  const theme = useTheme();
  return (
    <View
      testID="teacher-quiz-scores"
      style={{ flex: 1, backgroundColor: theme.colors.background }}
    />
  );
}
