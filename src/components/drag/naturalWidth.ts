import { Platform, ViewStyle } from 'react-native';

/**
 * For the copy under the finger. On the web it is placed absolutely with only
 * a `left`, so the browser gives it no more than the room to the right of it:
 * near that edge an ordinary word would break in two. With this it takes its
 * natural width there too, inside its minWidth and maxWidth. A phone's layout
 * does not do this, so there it is nothing.
 */
export const NATURAL_WIDTH: ViewStyle | null =
  Platform.OS === 'web' ? ({ width: 'max-content' } as unknown as ViewStyle) : null;
