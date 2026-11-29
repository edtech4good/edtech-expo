import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { INITIAL_REGION_TEXT } from '../kit/announcerLogic';
import { registerOfflineRegion } from './offlineAnnouncement';

/**
 * The web's one offline live region: always present, empty, visually hidden,
 * role="status" aria-live="polite". Mount it ONCE, above every route that shows
 * an OfflineBanner (the learner layout); offlineAnnouncement.ts fills it a
 * moment after an offline spell starts and clears it when the spell ends.
 * Draws nothing on native.
 */
export default function OfflineAnnouncerRegion() {
  const [text, setText] = useState(INITIAL_REGION_TEXT);
  useEffect(() => registerOfflineRegion(setText), []);
  if (Platform.OS !== 'web') return null;
  return (
    <View pointerEvents="none" style={styles.region}>
      <Text
        // rn-web maps `role` to the DOM attribute; aria-live makes it polite.
        {...({ role: 'status', 'aria-live': 'polite', 'aria-atomic': true } as object)}>
        {text}
      </Text>
    </View>
  );
}

// Visually hidden but still in the accessibility tree, as in Announcer.
const styles = StyleSheet.create({
  region: {
    position: 'absolute',
    width: 1,
    height: 1,
    overflow: 'hidden',
    opacity: 0.01,
  },
});
