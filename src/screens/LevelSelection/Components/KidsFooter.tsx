import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from 'styled-components/native';
import { AppButton } from '@/components';

/** From this window width the button is narrower than the screen, and centred. */
const WIDE_FROM = 768;
const WIDE_BUTTON = 480;

/**
 * The one button that starts what comes next, kept on screen under the list on
 * the kids module and lesson screens.
 */
export default function KidsFooter({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  return (
    <View
      testID="kids-footer"
      style={{
        width: '100%',
        backgroundColor: theme.colors.surface,
        borderTopWidth: 1,
        borderTopColor: theme.colors.divider,
        paddingHorizontal: theme.layouts.large,
        paddingTop: theme.layouts.medium,
        paddingBottom: Math.max(insets.bottom, theme.layouts.large),
      }}>
      <View
        style={{
          width: '100%',
          maxWidth: width >= WIDE_FROM ? WIDE_BUTTON : undefined,
          alignSelf: 'center',
        }}>
        <AppButton size="lg" label={label} fullWidth onPress={onPress} />
      </View>
    </View>
  );
}
