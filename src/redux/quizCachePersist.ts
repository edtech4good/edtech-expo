/**
 * How the quiz cache reaches the disk: under its own key, apart from the
 * root blob (session, unsent results, progress, lesson cache). Free of
 * native imports so a test can read it; Store.ts supplies AsyncStorage.
 *
 * Why apart: the cache is the one bulky slice. Kept in the root blob it could
 * push that row past what the platform's storage reads back (Android's
 * AsyncStorage stops returning a row near 2 MB; a full browser store stops
 * accepting writes), and a failed read of the root blob rehydrates empty and
 * writes the emptiness back over the session and the queue. On its own key,
 * a failure here costs a cache and nothing else.
 */
export const QUIZ_CACHE_PERSIST_KEY = 'quizCache';

/** Practices have a row of their own, so neither cache can crowd out the other. */
export const PRACTICE_CACHE_PERSIST_KEY = 'practiceCache';

const cachePersistConfig = (key: string, storage: unknown) => ({
  key,
  version: 1,
  storage: storage as any,
  // Same reasoning as the root key (Store.ts / rootPersist.ts): redux-persist's
  // default 5 s timeout rehydrates EMPTY when the read is slow (cold starts of
  // 8 s are seen on low-end tablets) and then writes the emptiness back over
  // what is on disk. Wait however long it takes; PersistGate holds the UI.
  timeout: 0,
});

export const quizCachePersistConfig = (storage: unknown) =>
  cachePersistConfig(QUIZ_CACHE_PERSIST_KEY, storage);
export const practiceCachePersistConfig = (storage: unknown) =>
  cachePersistConfig(PRACTICE_CACHE_PERSIST_KEY, storage);
