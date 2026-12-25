import { Dimensions, useWindowDimensions } from 'react-native';
import { useTheme } from 'styled-components/native';
import useIsPhone from '../services/hooks/useIsPhone';
import { kidsGrid, KidsGridKind } from './kidsGrid';

/**
 * The kids grid for this window, for the lists and the cards alike.
 *
 * A native phone never gets a grid wider than its screen's shorter side: a
 * full-screen video turns the phone, and a list whose column count changed
 * would be rebuilt and scroll the child back to the first card. The window's
 * own height does not count, because in split screen it can be shorter than
 * the window is wide. `layoutWidth` is the width the grid was worked out for.
 */
export default function useKidsGrid(kind: KidsGridKind) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const isPhone = useIsPhone();
  const screen = Dimensions.get('screen');
  const layoutWidth = isPhone
    ? Math.min(width, screen.width, screen.height)
    : width;
  return {
    ...kidsGrid(kind, layoutWidth, theme.layouts.large),
    layoutWidth,
  };
}
