import { useEffect } from 'react';
import { Platform } from 'react-native';

import { AnnouncerProvider, useAnnouncer } from '@/components/kit/Announcer';

/** Said this long after the last letter, so that no key is spoken over. */
const AFTER_MS = 500;

function Say({ typed, result }: { typed: string; result: string }) {
  const announcer = useAnnouncer();
  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => announcer?.announce(result), AFTER_MS);
    return () => clearTimeout(timer);
  }, [typed, result, announcer]);
  return null;
}

/**
 * How many a search found, or that it found nobody, for a phone's screen
 * reader: it does not hear a text nobody sees. Nothing on the web, where the
 * page's own live region says it. `result` is '' while nothing is searched for.
 */
export default function SayFound(props: { typed: string; result: string }) {
  if (Platform.OS === 'web') return null;
  return (
    <AnnouncerProvider>
      <Say {...props} />
    </AnnouncerProvider>
  );
}
