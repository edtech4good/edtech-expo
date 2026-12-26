import { persistReducer } from 'redux-persist';
import type { Transform } from 'redux-persist';
import { buildReducers } from './CombinedReducers';
import { persistWhitelist } from './persistWhitelist';
import { practiceCachePersistConfig, quizCachePersistConfig } from './quizCachePersist';
import { practiceCacheSlice, quizCacheSlice } from './slices/QuizCacheSlice';
import { listCachePersistConfig } from './listCachePersist';
import { listCacheSlice } from './slices/ListCacheSlice';
import { teacherPagesPersistConfig } from './teacherPagesPersist';
import { teacherPagesSlice } from './slices/TeacherPagesSlice';

/**
 * The store's reducer: the root persisted blob (the whitelisted slices) with
 * the quiz cache, the practice cache, the list cache and the teacher's answers nested under
 * their OWN persist keys (quizCachePersist.ts, listCachePersist.ts,
 * teacherPagesPersist.ts), so the bulky ones can never grow or break the root
 * blob that holds the session and the unsent results. Free of native imports
 * so a test can build it over an in-memory storage; Store.ts supplies
 * AsyncStorage, the auth transform, and where the teacher's answers go (the
 * web keeps them per tab).
 */
export const buildRootReducer = (
  storage: unknown,
  transforms: Transform<any, any>[] = [],
  teacherStorage: unknown = storage,
) =>
  persistReducer(
    {
      key: 'root',
      version: 1,
      storage: storage as any,
      whitelist: persistWhitelist,
      transforms,
      // Wait for storage however long it takes. redux-persist's default 5 s
      // timeout rehydrates with EMPTY state when the read is slow (a cold
      // start on a low-end tablet, or a dev bundle still loading), ignores the
      // real data when it arrives, and immediately writes the empty state back
      // over it: the session and the unsynced pendingResult queue are gone.
      // PersistGate holds the UI until rehydration, so the cost is that a read
      // that never returns keeps the app on the start screen; relaunching
      // retries it. Losing a learner's offline results is the worse failure.
      timeout: 0,
    },
    buildReducers(
      persistReducer(quizCachePersistConfig(storage), quizCacheSlice.reducer),
      persistReducer(listCachePersistConfig(storage), listCacheSlice.reducer),
      persistReducer(practiceCachePersistConfig(storage), practiceCacheSlice.reducer),
      persistReducer(teacherPagesPersistConfig(teacherStorage), teacherPagesSlice.reducer),
    ) as any,
  );
