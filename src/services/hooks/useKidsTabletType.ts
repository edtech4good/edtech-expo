import { useWindowDimensions } from 'react-native';
import { useTheme } from 'styled-components/native';
import { kidsUsesTabletType } from '../navShell';
import useIsPhone from './useIsPhone';

/**
 * The one rule for whether the kids design uses tablet-sized type in this
 * window, for useNavShell and the question kit alike. It comes back as a
 * function so the theme is only asked for its breakpoint where the answer
 * matters.
 */
export default function useKidsTabletType(): () => boolean {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const isPhone = useIsPhone();
  return () =>
    kidsUsesTabletType({
      width,
      isPhone,
      defaultMinWidth: theme.breakpoints.DEFAULT_MIN_WIDTH,
    });
}
