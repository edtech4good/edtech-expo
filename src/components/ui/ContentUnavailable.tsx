import { Text, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from 'styled-components/native';
import { AppButton } from '@/components/ui';
import { useDesign, useTypeRole } from '@/services';
import EmptyPicture from './EmptyPicture';

export type ContentUnavailableReason = 'needsConnection' | 'unavailable';

/**
 * What a screen shows when it has nothing to show and no way to get it: the
 * page was never opened on this device and the connection is gone (it needs
 * one the first time), or the server has nothing for it. A message, and the
 * way back when the screen has one (Home has none). Shared by the quiz screen,
 * the lists a learner drills through (curricula, grades, modules, lessons of
 * a module) and a lesson's activities.
 *
 * `messagePrefix` is the i18n namespace holding one string per reason
 * (`<prefix>.needsConnection`, `<prefix>.unavailable`). `testIDPrefix` names
 * the box, its message and its back button. Theme tokens and the shared button
 * only, so it reads the same in the corporate and kids themes; kids adds a
 * picture per reason, for a child who cannot read the message. Min-heights, no
 * caps, no letter-spacing (Khmer).
 */
export default function ContentUnavailable({
  reason,
  messagePrefix = 'screen.offline',
  testIDPrefix = 'content-unavailable',
  onBack,
  onRetry,
}: {
  reason: ContentUnavailableReason;
  messagePrefix?: string;
  testIDPrefix?: string;
  onBack?: () => void;
  /** A way to ask again (Home has no screen to go back to). The quiz does not use it. */
  onRetry?: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const body = useTypeRole('body');
  const { isCorporate } = useDesign();
  // No room for the picture beside the message and two buttons on a phone held
  // sideways.
  const hasPicture = useWindowDimensions().height >= 480 && !isCorporate;
  return (
    <View
      testID={testIDPrefix}
      style={{
        flex: 1,
        backgroundColor: theme.colors.background,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: theme.layouts.pageHorizontalPadding,
      }}>
      {hasPicture && (
        <EmptyPicture
          reason={reason}
          testID={`${testIDPrefix}-picture`}
          style={{ marginBottom: theme.layouts.medium }}
        />
      )}
      <Text
        testID={`${testIDPrefix}-message`}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={{
          ...body,
          color: theme.colors.onBackground,
          textAlign: 'center',
          marginBottom: onBack || onRetry ? theme.layouts.large : 0,
        }}>
        {t(`${messagePrefix}.${reason}`)}
      </Text>
      {/* Kids: two buttons of one width under the picture. Corporate: at the
          start of the line, as before. */}
      <View
        style={
          isCorporate ? { alignSelf: 'stretch' } : { width: 240, maxWidth: '100%' }
        }>
        {onRetry && (
          <AppButton
            testID={`${testIDPrefix}-retry`}
            variant="primary"
            label={t('screen.myProgress.retry')}
            onPress={onRetry}
            fullWidth={!isCorporate}
          />
        )}
        {onBack && onRetry && <View style={{ height: theme.layouts.medium }} />}
        {onBack && (
          <AppButton
            testID={`${testIDPrefix}-back`}
            variant={onRetry ? 'secondary' : 'primary'}
            label={t('button.back')}
            onPress={onBack}
            fullWidth={!isCorporate}
          />
        )}
      </View>
    </View>
  );
}
