import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { TeacherLearnerAnswer } from '@/models';
import type { RootState } from '../Store';
import { clearAllData } from '../CommonAction';
import { AuthenticationActions } from './AuthenticationSlice';
import { utf8Bytes } from './QuizCacheSlice';

/**
 * The answers to the teacher's requests, so a page shows what was there at
 * once and keeps it when asking again fails.
 *
 * They hold learners' names, so they belong to one teacher's session: signing
 * out, a session the server ended, another account and a start with nobody
 * signed in all empty this slice. It is written to the device under a key of
 * its own (teacherPagesPersist.ts), never in the root blob; emptying it takes
 * that key away.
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
  /** UTF-8 size of `data` as JSON: what it costs to keep on the device. */
  bytes: number;
  /** Read from the device and not answered since the app started. */
  restored?: boolean;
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

/** Nothing kept, and a new session: an answer still out is not for it. */
const emptied = (state: TeacherPagesState): TeacherPagesState => ({
  ...initialState,
  session: state.session + 1,
});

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
      const bytes = utf8Bytes(JSON.stringify(data) ?? '');
      state.entries[key] = { data, savedAt, used: state.tick, bytes };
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
    /**
     * The teacher's classes are these now: what is kept about any other goes. An
     * answer's class is in its key, a learner's in the answer.
     */
    keepClasses: (state, action: PayloadAction<{ ownerId: string; classIds: string[] }>) => {
      const { ownerId, classIds } = action.payload;
      if (state.ownerId !== ownerId) return;
      Object.entries(state.entries).forEach(([key, entry]) => {
        if (key === teacherKeys.classes) return;
        const [kind, inKey] = key.split('/');
        const classId =
          kind === 'learner'
            ? (entry.data as Partial<TeacherLearnerAnswer>).learner?.class?.standardid
            : inKey;
        if (classId !== undefined && !classIds.includes(classId)) delete state.entries[key];
      });
    },
    /** Nobody is signed in: whatever was kept goes. */
    drop: state => (state.ownerId === null ? state : emptied(state)),
  },
  extraReducers: builder => {
    builder.addCase(clearAllData, emptied);
    // Whoever is signed in from here on: another account, or nobody, keeps
    // nothing of the teacher's.
    builder.addCase(AuthenticationActions.updateAccessToken, (state, action) =>
      state.ownerId === null || action.payload.profile?.schooluserid === state.ownerId
        ? state
        : emptied(state),
    );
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
