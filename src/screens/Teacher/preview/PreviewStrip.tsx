import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import AppButton from '@/components/ui/AppButton';
import usePageText from '@/components/ui/usePageText';
import { useDesign } from '@/services';
import { useLearnerRoutes } from '@/screens/learnerRoutes';

/**
 * The line over every page a teacher looks at as learners see it: that nothing
 * is saved, and Close.
 */
export default function PreviewStrip({ topInset = 0 }: { topInset?: number }) {
  const { t } = useTranslation();
  const { isCorporate } = useDesign();
  const { text, theme } = usePageText();
  const { leave } = useLearnerRoutes();
  return (
    <View
      testID="preview-strip"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 16,
        paddingTop: 8 + topInset,
        paddingBottom: 8,
        backgroundColor: isCorporate
          ? theme.colors.cards[2].primary
          : theme.colors.primaryLight,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.divider,
      }}>
      <Text
        style={[
          text('body', 'semi', 14, theme.colors.onBackground, 20),
          { flex: 1, minWidth: 0 },
        ]}>
        {t('teacher.preview.note')}
      </Text>
      {/* White behind the button: its blue is too faint on the kids' tint. */}
      <View
        style={{
          flexShrink: 0,
          borderRadius: theme.button.radius,
          backgroundColor: theme.colors.surface,
        }}>
        <AppButton
          testID="preview-close"
          variant="secondary"
          label={t('button.close')}
          onPress={leave}
        />
      </View>
    </View>
  );
}
