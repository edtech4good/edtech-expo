/**
 * The widest a header's centred title may be beside the permanent rail or side
 * menu. The header counts that width from the window, but it is narrower than
 * the window by the menu, so a long title would run over the back arrow.
 */
import { NAV_RAIL_WIDTH, NAV_SIDEBAR_WIDTH } from '@/components';
import { useNavShell } from '@/services';
import { useWindowDimensions } from 'react-native';

/** Kept clear on each side of the title for the header's buttons. */
const BESIDE_TITLE = 80;

/** Undefined without a permanent rail or side menu: nothing to limit. */
export function useHeaderTitleMaxWidth(): number | undefined {
  const { width } = useWindowDimensions();
  const { isSidebar, hasPermanentNav } = useNavShell();
  if (!hasPermanentNav) return undefined;
  const menu = isSidebar ? NAV_SIDEBAR_WIDTH : NAV_RAIL_WIDTH;
  return width - menu - 2 * BESIDE_TITLE;
}
