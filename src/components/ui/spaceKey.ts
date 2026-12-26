import { Platform } from 'react-native';

interface SpaceKeyEvent {
  key: string;
  /** The key is being held down. */
  repeat?: boolean;
  preventDefault: () => void;
}

/**
 * Space for a radio button on the web, where react-native-web gives it to
 * buttons only: it chooses, once however long the key is held, and the page
 * does not scroll. Spread it on the Pressable. Nothing elsewhere.
 */
export function spaceKey(choose: () => void): object {
  if (Platform.OS !== 'web') return {};
  return {
    onKeyDown: (event: SpaceKeyEvent) => {
      if (event.key !== ' ' && event.key !== 'Spacebar') return;
      event.preventDefault();
      if (!event.repeat) choose();
    },
  };
}
