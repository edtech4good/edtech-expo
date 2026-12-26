import { Platform } from 'react-native';

interface SpaceKeyEvent {
  key: string;
  preventDefault: () => void;
}

const isSpace = ({ key }: SpaceKeyEvent) => key === ' ' || key === 'Spacebar';

/**
 * Space for a radio button on the web, where react-native-web gives it to
 * buttons only: it chooses when the key comes up, once however long it was
 * held, and the page does not scroll. Choosing on the way down would leave the
 * held key to repeat on whatever has the focus next. Spread it on the
 * Pressable. Nothing elsewhere.
 */
export function spaceKey(choose: () => void): object {
  if (Platform.OS !== 'web') return {};
  return {
    onKeyDown: (event: SpaceKeyEvent) => {
      if (isSpace(event)) event.preventDefault();
    },
    onKeyUp: (event: SpaceKeyEvent) => {
      if (!isSpace(event)) return;
      event.preventDefault();
      choose();
    },
  };
}
