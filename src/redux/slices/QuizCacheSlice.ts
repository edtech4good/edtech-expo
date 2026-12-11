import { createSlice, original, PayloadAction } from '@reduxjs/toolkit';
import _ from 'lodash';
import type { RootState } from '../Store';
import type {
  LessonPracticeResource,
  LessonQuizResource,
  LevelQuizResource,
} from '@/models';

const name = 'quizCache';

export type QuizCacheKind = 'lesson' | 'level' | 'practice';
export type QuizCacheRow =
  | LessonQuizResource
  | LevelQuizResource
  | LessonPracticeResource;

// Content only, unkeyed by user (like lessonCache): the rows are exactly what
// GET question/quiz/:id, question/level/:id or question/practice/:id answered, translations
// included, so the language overlay still works offline. Never a result, an
// answer or a score.
//
// Size. This slice is persisted under its OWN key (see quizCachePersist.ts),
// never in the root blob that holds the session and the unsent results, and
// it is held to a byte budget: the least-recently-cached quizzes go first
// while the UTF-8 size of the stored rows is over MAX_CACHED_QUIZ_BYTES (and
// there is a count cap besides). A realistic question (question and its
// questionobject copy, Khmer translations, option audio URLs) weighs about
// 5 KB (measured in the quizCache test), so the budget holds about 100
// questions: a handful of quizzes or practices of ten. Practices share the
// budget and the count cap; the bytes bind long before the count (a practice
// of ten is about 50 KB), so the cap of 30 was left alone.
export const MAX_CACHED_QUIZZES = 30;
export const MAX_CACHED_QUIZ_BYTES = 500 * 1024;

/** UTF-8 size of a string in bytes (Khmer is 3 bytes a character). */
export function utf8Bytes(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    if (c < 0x80) bytes += 1;
    else if (c < 0x800) bytes += 2;
    else if (c >= 0xd800 && c <= 0xdbff) {
      bytes += 4; // a surrogate pair is one 4-byte character
      i += 1;
    } else bytes += 3;
  }
  return bytes;
}

interface QuizCacheState {
  byKey: Record<string, QuizCacheRow[]>;
  // UTF-8 bytes of each entry's JSON, kept so a write need not re-measure the rest.
  sizes: Record<string, number>;
  // Insertion order, oldest first: the least-recently-cached quiz goes first.
  order: string[];
}

const initialState: QuizCacheState = { byKey: {}, sizes: {}, order: [] };

/** Lesson quizzes, module quizzes and practices have separate id spaces. */
export const quizCacheKey = (kind: QuizCacheKind, id: string) => `${kind}:${id}`;

export const quizCacheSlice = createSlice({
  name,
  initialState,
  reducers: {
    cacheQuiz: (
      state,
      action: PayloadAction<{ kind: QuizCacheKind; id: string; rows: QuizCacheRow[] }>,
    ) => {
      const { kind, id, rows } = action.payload;
      if (!id || !Array.isArray(rows) || rows.length === 0) return;
      const key = quizCacheKey(kind, id);
      if (!state.sizes) state.sizes = {};
      // Same rows as already kept: nothing to rewrite. A quiz in use still
      // counts as recently used, so move it to the back of the order unless
      // it is already last (then the state is untouched and nothing is written).
      if (_.isEqual(original(state)?.byKey?.[key], rows)) {
        if (state.order[state.order.length - 1] !== key) {
          state.order = state.order.filter(k => k !== key);
          state.order.push(key);
        }
        return;
      }
      const size = utf8Bytes(JSON.stringify(rows));
      if (size > MAX_CACHED_QUIZ_BYTES) {
        // Too big to keep at all; an older copy of it is no use either.
        delete state.byKey[key];
        delete state.sizes[key];
        state.order = state.order.filter(k => k !== key);
        return;
      }
      state.byKey[key] = rows as any;
      state.sizes[key] = size;
      // Re-caching moves it to the back instead of duplicating it.
      state.order = state.order.filter(k => k !== key);
      state.order.push(key);
      const total = () =>
        state.order.reduce((sum, k) => sum + (state.sizes[k] ?? 0), 0);
      while (
        state.order.length > MAX_CACHED_QUIZZES ||
        total() > MAX_CACHED_QUIZ_BYTES
      ) {
        const oldest = state.order.shift();
        if (!oldest) break;
        delete state.byKey[oldest];
        delete state.sizes[oldest];
      }
    },

    // The server no longer has the quiz (404, or no switched-on question):
    // an old copy must not be offered.
    removeCachedQuiz: (
      state,
      action: PayloadAction<{ kind: QuizCacheKind; id: string }>,
    ) => {
      const key = quizCacheKey(action.payload.kind, action.payload.id);
      delete state.byKey[key];
      if (state.sizes) delete state.sizes[key];
      state.order = state.order.filter(k => k !== key);
    },
  },
});

/** The raw cached rows (the hook overlays the language), or undefined. */
export const getCachedQuiz =
  (kind: QuizCacheKind, id: string | undefined) =>
  (state: RootState): QuizCacheRow[] | undefined =>
    id ? (state.quizCache?.byKey[quizCacheKey(kind, id)] as QuizCacheRow[] | undefined) : undefined;

export const QuizCacheActions = quizCacheSlice.actions;
