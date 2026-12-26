/**
 * Text in the header bar and the tab bar follows the system's text size up to a
 * limit, and the bars grow with it. The sizes are multiplied here, so those
 * texts are drawn with font scaling off (see useNavShellOptions). At the usual
 * size and below, and on the web, nothing is changed.
 */
import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { useTheme } from 'styled-components/native';

import { khmerRoom } from './khmerRoom';

/** A bar has no room for text larger than this many times the usual. */
const LARGEST = 1.3;

/** How much larger than usual the text in a bar is: 1 to the limit. */
export function useBarTextScale(): number {
  const { fontScale } = useWindowDimensions();
  return fontScale > 1 ? Math.min(fontScale, LARGEST) : 1;
}

/**
 * The size of a title in the header bar, with its room when it is Khmer. For the
 * shell's own titles and for a page that sets a `headerTitleStyle` of its own.
 */
export function useHeaderTitleSize(khmer: boolean): {
  fontSize: number;
  paddingBottom?: number;
  marginBottom?: number;
} {
  const theme = useTheme();
  const scale = useBarTextScale();
  const size = theme.fontSizes.h4;

  const fontSize = size * scale;
  // Read on every render: the room follows the system size below 1 too, where
  // `scale` stays 1. Above 1 the size is already the size on screen.
  const room = khmer
    ? khmerRoom(fontSize, undefined, 1, scale === 1)?.paddingBottom
    : undefined;

  return useMemo(
    () => ({
      fontSize,
      ...(room ? { paddingBottom: room, marginBottom: -room } : {}),
    }),
    [fontSize, room],
  );
}
