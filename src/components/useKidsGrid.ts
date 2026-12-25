import { useWindowDimensions } from 'react-native';
import { useTheme } from 'styled-components/native';
import useIsPhone from '../services/hooks/useIsPhone';
import { kidsGrid, KidsGridKind } from './kidsGrid';

/**
 * The kids grid for this window, for the lists and the cards alike.
 *
 * A native phone always gets the grid of its upright width (the shorter side):
 * a full-screen video turns the phone, and a list whose column count changed
 * would be rebuilt and scroll the child back to the first card. `layoutWidth`
 * is the width the grid was worked out for.
 */
export default function useKidsGrid(kind: KidsGridKind) {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const isPhone = useIsPhone();
  const layoutWidth = isPhone ? Math.min(width, height) : width;
  return {
    ...kidsGrid(kind, layoutWidth, theme.layouts.large),
    layoutWidth,
  };
}
