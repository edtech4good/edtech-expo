/**
 * How the list cache (subjects, grades, modules, lessons of a module) reaches
 * the disk: under its own key, apart from the root blob that holds the
 * session and the unsent results. Same reasoning as quizCachePersist.ts: a
 * level entry carries every lesson of a module with its activities and its
 * translations, so a learner who has opened many modules could push a shared
 * blob towards what the platform's storage reads back; on its own key a
 * failure here costs a cache and nothing else. Free of native imports so a
 * test can read it; Store.ts supplies AsyncStorage.
 */
export const LIST_CACHE_PERSIST_KEY = 'listCache';

export const listCachePersistConfig = (storage: unknown) => ({
  key: LIST_CACHE_PERSIST_KEY,
  version: 1,
  storage: storage as any,
  // As the root key and the quiz cache: wait however long the read takes
  // instead of rehydrating empty and writing the emptiness back.
  timeout: 0,
});
