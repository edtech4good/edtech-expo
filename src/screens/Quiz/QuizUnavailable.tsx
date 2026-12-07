import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from 'styled-components/native';
import { AppButton } from '@/components/ui';
import { useTypeRole } from '@/services';

export type QuizUnavailableReason = 'needsConnection' | 'unavailable';

/**
 * What the quiz screen shows when it has no questions to ask: the quiz was
 * never opened on this device and the connection is gone (it needs one the
 * first time), or the server has no questions for it. A message and the way
 * back; theme tokens and the shared button only, so it reads the same in the
 * corporate and kids themes. Min-heights, no caps, no letter-spacing (Khmer).
 */
export default function QuizUnavailable({
  reason,
  onBack,
}: {
  reason: QuizUnavailableReason;
  onBack: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const body = useTypeRole('body');
  return (
    <View
      testID="quiz-unavailable"
      style={{
        flex: 1,
        backgroundColor: theme.colors.background,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: theme.layouts.pageHorizontalPadding,
      }}>
      <Text
        testID="quiz-unavailable-message"
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={{
          ...body,
          color: theme.colors.onBackground,
          textAlign: 'center',
          marginBottom: theme.layouts.large,
        }}>
        {t(`screen.quiz.${reason}`)}
      </Text>
      <AppButton
        testID="quiz-unavailable-back"
        variant="primary"
        label={t('button.back')}
        onPress={onBack}
      />
    </View>
  );
}
