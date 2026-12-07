import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '../Store';
import type { LessonQuizResource, LevelQuizResource } from '@/models';

const name = 'quizCache';

export type QuizCacheKind = 'lesson' | 'level';
export type QuizCacheRow = LessonQuizResource | LevelQuizResource;

// Content only, unkeyed by user (like lessonCache): the rows are exactly what
// GET question/quiz/:id or question/level/:id answered, translations
// included, so the language overlay still works offline. Never a result, an
// answer or a score.
//
// Size: a typical quiz is 10 text-choice questions of about 2 KB each (both
// languages, measured in the quizCache test: about 20 KB an entry), so 30
// entries is about 600 KB at the outside. Image questions weigh the same
// (the image is a URL, not stored).
export const MAX_CACHED_QUIZZES = 30;

interface QuizCacheState {
  byKey: Record<string, QuizCacheRow[]>;
  // Insertion order, oldest first: the least-recently-cached quiz goes first
  // when byKey grows past MAX_CACHED_QUIZZES.
  order: string[];
}

const initialState: QuizCacheState = { byKey: {}, order: [] };

/** Lesson quizzes and module quizzes have separate id spaces. */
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
      state.byKey[key] = rows as any;
      // Re-caching moves it to the back instead of duplicating it.
      state.order = state.order.filter(k => k !== key);
      state.order.push(key);
      while (state.order.length > MAX_CACHED_QUIZZES) {
        const oldest = state.order.shift();
        if (oldest) delete state.byKey[oldest];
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
