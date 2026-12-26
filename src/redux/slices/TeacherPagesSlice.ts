import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '../Store';
import { clearAllData } from '../CommonAction';

/**
 * The answers to the teacher's requests, so a page shows what was there at
 * once and keeps it when asking again fails.
 *
 * In memory only: not in persistWhitelist and with no persist key, so no
 * learner's name is written to the device. Everything here is plain data, so
 * keeping it on disk can be added without changing its shape.
 */

/** The keys an answer is kept under, one per request. */
export const teacherKeys = {
  classes: 'classes',
  overview: (standardid: string) => `overview/${standardid}`,
  learner: (studentid: string) => `learner/${studentid}`,
  module: (standardid: string, levelid: string) => `module/${standardid}/${levelid}`,
  lesson: (standardid: string, lessonid: string) => `lesson/${standardid}/${lessonid}`,
  quiz: (standardid: string, levelid: string) => `quiz/${standardid}/${levelid}`,
} as const;

/** How many answers are kept besides the list of classes. */
export const TEACHER_ENTRIES_MAX = 20;

export interface TeacherEntry {
  /** The answer's `data`, as it came. */
  data: unknown;
  /** When it arrived, on this device's clock. */
  savedAt: number;
  /** Order of use: the lowest has been unused the longest. */
  used: number;
}

export interface TeacherPagesState {
  /** `schooluserid` of the teacher every entry belongs to. */
  ownerId: string | null;
  entries: Record<string, TeacherEntry>;
  tick: number;
  /** Goes up at each sign-out: an answer asked for before it is not kept. */
  session: number;
}

const initialState: TeacherPagesState = {
  ownerId: null,
  entries: {},
  tick: 0,
  session: 0,
};

export const teacherPagesSlice = createSlice({
  name: 'teacherPages',
  initialState,
  reducers: {
    save: (
      state,
      action: PayloadAction<{ ownerId: string; key: string; data: unknown; savedAt: number }>,
    ) => {
      const { ownerId, key, data, savedAt } = action.payload;
      if (state.ownerId !== ownerId) {
        state.ownerId = ownerId;
        state.entries = {};
      }
      state.tick += 1;
      state.entries[key] = { data, savedAt, used: state.tick };
      const counted = Object.keys(state.entries).filter(k => k !== teacherKeys.classes);
      counted
        .sort((a, b) => state.entries[a].used - state.entries[b].used)
        .slice(0, Math.max(0, counted.length - TEACHER_ENTRIES_MAX))
        .forEach(k => delete state.entries[k]);
    },
    touch: (state, action: PayloadAction<{ ownerId: string; key: string }>) => {
      const { ownerId, key } = action.payload;
      const entry = state.ownerId === ownerId ? state.entries[key] : undefined;
      if (!entry) return;
      state.tick += 1;
      entry.used = state.tick;
    },
    forget: (state, action: PayloadAction<{ ownerId: string; key: string }>) => {
      const { ownerId, key } = action.payload;
      if (state.ownerId === ownerId) delete state.entries[key];
    },
  },
  extraReducers: builder => {
    builder.addCase(clearAllData, state => ({
      ...initialState,
      session: state.session + 1,
    }));
  },
});

export const getTeacherEntry =
  (ownerId: string | null | undefined, key: string | null) =>
  (state: RootState): TeacherEntry | undefined => {
    const pages: TeacherPagesState | undefined = state.teacherPages;
    return key && ownerId && pages?.ownerId === ownerId ? pages.entries[key] : undefined;
  };

export const getTeacherSession = (state: RootState): number =>
  state.teacherPages?.session ?? 0;

export const TeacherPagesActions = teacherPagesSlice.actions;
