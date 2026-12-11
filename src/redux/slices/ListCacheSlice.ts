import { createSlice, original, PayloadAction } from '@reduxjs/toolkit';
import _ from 'lodash';
import type { RootState } from '../Store';
import type { Course, Level, Subject, Unit } from '@/models';
import { utf8Bytes } from './QuizCacheSlice';

const name = 'listCache';

// The lists a learner drills through (curricula, grades, modules, and the
// lessons of a module) as the server sent them, translations included, so the
// language overlay still works offline and the screens open with no
// connection. Content AND this learner's lesson status as last seen: showing
// the last-known status offline is accepted; queued results are not merged in
// here.
//
// Per learner (byUser[schooluserid]), because the level rows carry that
// learner's status and a shared phone must never show one learner's lists to
// another. Kept across logout, deliberately not wired to clearAllData, for the
// same reason as LibrarySlice (a shared device cycling through learners): so
// it is capped to the current learner plus MAX_OTHER_USERS recent ones.
//
// Each per-parent map is capped with least-recently-written eviction (as
// LessonCacheSlice does). The module (level) entries are the bulky ones (every
// lesson of a module with its activities and translations, about 3 KB a
// lesson), so that map is also held to a byte budget per learner, which gives
// one learner's entry a hard upper size. Persisted under its OWN key
// (listCachePersist.ts), never in the root blob.
export const MAX_OTHER_USERS = 3;
export const MAX_CACHED_COURSE_LISTS = 10;
export const MAX_CACHED_UNIT_LISTS = 20;
export const MAX_CACHED_LEVELS = 30;
export const MAX_CACHED_LEVEL_BYTES = 256 * 1024;

export type ListMap = 'courses' | 'units' | 'levels';
const LIMITS: Record<ListMap, number> = {
  courses: MAX_CACHED_COURSE_LISTS,
  units: MAX_CACHED_UNIT_LISTS,
  levels: MAX_CACHED_LEVELS,
};

export interface ListCacheUserEntry {
  subjects?: Subject[];
  courses: Record<string, Course[]>;
  units: Record<string, Unit[]>;
  levels: Record<string, Level>;
  // UTF-8 bytes of each cached level's JSON, kept so a write need not re-measure the rest.
  levelSizes?: Record<string, number>;
  // Oldest first, per map: the least-recently-written parent goes first.
  order: Record<ListMap, string[]>;
}

interface ListCacheState {
  byUser: Record<string, ListCacheUserEntry>;
  // Most-recently-used first (see LibrarySlice).
  recentOwnerIds: string[];
}

const initialState: ListCacheState = { byUser: {}, recentOwnerIds: [] };

const emptyEntry = (): ListCacheUserEntry => ({
  courses: {},
  units: {},
  levels: {},
  order: { courses: [], units: [], levels: [] },
});

// Brings the owner's entry to the front of the recency list, evicts the
// learners past the cap, and returns the (possibly new) entry to write to.
function touchOwner(state: ListCacheState, ownerId: string): ListCacheUserEntry {
  if (!state.byUser[ownerId]) state.byUser[ownerId] = emptyEntry();
  const front = state.recentOwnerIds[0] === ownerId;
  if (!front) {
    state.recentOwnerIds = [ownerId, ...state.recentOwnerIds.filter(id => id !== ownerId)];
  }
  if (state.recentOwnerIds.length > 1 + MAX_OTHER_USERS) {
    const keepIds = state.recentOwnerIds.slice(0, 1 + MAX_OTHER_USERS);
    state.recentOwnerIds = keepIds;
    const keep = new Set(keepIds);
    Object.keys(state.byUser).forEach(id => {
      if (!keep.has(id)) delete state.byUser[id];
    });
  }
  return state.byUser[ownerId];
}

function writeParent(
  state: ListCacheState,
  map: ListMap,
  ownerId: string,
  parentId: string,
  rows: unknown,
) {
  if (!ownerId || !parentId) return;
  const before = original(state)?.byUser?.[ownerId]?.[map]?.[parentId];
  const entry = touchOwner(state, ownerId);
  const order = entry.order[map];
  if (_.isEqual(before, rows)) {
    // Unchanged refetch: nothing to rewrite, but a list in use is recent.
    if (order[order.length - 1] !== parentId) {
      entry.order[map] = order.filter(id => id !== parentId);
      entry.order[map].push(parentId);
    }
    return;
  }
  (entry[map] as Record<string, unknown>)[parentId] = rows;
  entry.order[map] = order.filter(id => id !== parentId);
  entry.order[map].push(parentId);
  while (entry.order[map].length > LIMITS[map]) {
    const oldest = entry.order[map].shift();
    if (oldest) delete (entry[map] as Record<string, unknown>)[oldest];
  }
}

function forgetParent(state: ListCacheState, map: ListMap, ownerId: string, parentId: string) {
  const entry = state.byUser[ownerId];
  if (!entry || !parentId || !(parentId in entry[map])) return;
  delete (entry[map] as Record<string, unknown>)[parentId];
  if (map === 'levels' && entry.levelSizes) delete entry.levelSizes[parentId];
  entry.order[map] = entry.order[map].filter(id => id !== parentId);
}

function writeLevel(state: ListCacheState, ownerId: string, unitId: string, level: Level) {
  if (!ownerId || !unitId) return;
  const before = original(state)?.byUser?.[ownerId]?.levels?.[unitId];
  const entry = touchOwner(state, ownerId);
  if (!entry.levelSizes) entry.levelSizes = {};
  const order = entry.order.levels;
  if (_.isEqual(before, level)) {
    if (order[order.length - 1] !== unitId) {
      entry.order.levels = order.filter(id => id !== unitId);
      entry.order.levels.push(unitId);
    }
    return;
  }
  const size = utf8Bytes(JSON.stringify(level));
  entry.order.levels = order.filter(id => id !== unitId);
  if (size > MAX_CACHED_LEVEL_BYTES) {
    // Too big to keep at all; an older copy of it is no use either.
    delete entry.levels[unitId];
    delete entry.levelSizes[unitId];
    return;
  }
  entry.levels[unitId] = level as any;
  entry.levelSizes[unitId] = size;
  entry.order.levels.push(unitId);
  const total = () =>
    entry.order.levels.reduce((sum, id) => sum + (entry.levelSizes?.[id] ?? 0), 0);
  while (entry.order.levels.length > MAX_CACHED_LEVELS || total() > MAX_CACHED_LEVEL_BYTES) {
    const oldest = entry.order.levels.shift();
    if (!oldest) break;
    delete entry.levels[oldest];
    delete entry.levelSizes[oldest];
  }
}

export const listCacheSlice = createSlice({
  name,
  initialState,
  reducers: {
    cacheSubjects: (state, action: PayloadAction<{ ownerId: string; rows: Subject[] }>) => {
      const { ownerId, rows } = action.payload;
      if (!ownerId || !Array.isArray(rows)) return;
      const before = original(state)?.byUser?.[ownerId]?.subjects;
      const entry = touchOwner(state, ownerId);
      if (!_.isEqual(before, rows)) entry.subjects = rows as any;
    },
    cacheCourses: (
      state,
      action: PayloadAction<{ ownerId: string; curriculumId: string; rows: Course[] }>,
    ) => {
      const { ownerId, curriculumId, rows } = action.payload;
      if (!Array.isArray(rows)) return;
      writeParent(state, 'courses', ownerId, curriculumId, rows);
    },
    cacheUnits: (
      state,
      action: PayloadAction<{ ownerId: string; courseId: string; rows: Unit[] }>,
    ) => {
      const { ownerId, courseId, rows } = action.payload;
      if (!Array.isArray(rows)) return;
      writeParent(state, 'units', ownerId, courseId, rows);
    },
    // The server says it no longer has the list for this learner (404: a
    // curriculum no longer assigned, a module switched off): an old copy must
    // not be offered.
    forgetCourses: (state, action: PayloadAction<{ ownerId: string; curriculumId: string }>) => {
      forgetParent(state, 'courses', action.payload.ownerId, action.payload.curriculumId);
    },
    forgetUnits: (state, action: PayloadAction<{ ownerId: string; courseId: string }>) => {
      forgetParent(state, 'units', action.payload.ownerId, action.payload.courseId);
    },
    forgetLevel: (state, action: PayloadAction<{ ownerId: string; unitId: string }>) => {
      forgetParent(state, 'levels', action.payload.ownerId, action.payload.unitId);
    },
    cacheLevel: (
      state,
      action: PayloadAction<{ ownerId: string; unitId: string; level: Level }>,
    ) => {
      const { ownerId, unitId, level } = action.payload;
      if (!level || !Array.isArray(level.lesson)) return;
      writeLevel(state, ownerId, unitId, level);
    },
  },
});

const entryOf = (state: RootState, ownerId: string | null | undefined) =>
  ownerId ? state.listCache?.byUser[ownerId] : undefined;

// The raw cached rows (the live slices overlay the language), or undefined
// when nothing is kept for this learner and parent.
export const getCachedSubjects =
  (ownerId: string | null | undefined) =>
  (state: RootState): Subject[] | undefined =>
    entryOf(state, ownerId)?.subjects;
export const getCachedCourses =
  (ownerId: string | null | undefined, curriculumId: string | undefined) =>
  (state: RootState): Course[] | undefined =>
    curriculumId ? entryOf(state, ownerId)?.courses[curriculumId] : undefined;
export const getCachedUnits =
  (ownerId: string | null | undefined, courseId: string | undefined) =>
  (state: RootState): Unit[] | undefined =>
    courseId ? entryOf(state, ownerId)?.units[courseId] : undefined;
export const getCachedLevel =
  (ownerId: string | null | undefined, unitId: string | undefined) =>
  (state: RootState): Level | undefined =>
    unitId ? entryOf(state, ownerId)?.levels[unitId] : undefined;

export const ListCacheActions = listCacheSlice.actions;
