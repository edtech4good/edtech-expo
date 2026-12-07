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

export const quizCachePersistConfig = (storage: unknown) => ({
  key: QUIZ_CACHE_PERSIST_KEY,
  version: 1,
  storage: storage as any,
});
