import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { RootState } from '../Store';
import {
  ActivityStatus,
  LessonActivityProgress,
  LevelSteps,
} from '@/models/Lesson';

const name = 'activityProgress';

export interface ActivityProgressEntry {
  status: ActivityStatus;
  /** 0-100. Only meaningful for learning (video) activities today. */
  progress?: number;
  /** Practice/quiz only: question count from the progress endpoint. */
  questionCount?: number;
  /**
   * Module (level) quiz only, keyed by the levelid: the best score so far, 0
   * to 100 rounded, from the server's `best_percentage` or a local attempt.
   * Only ever moves up, like the status.
   */
  bestPercentage?: number;
  /**
   * Module quiz only: what the server last said (status, best score), not
   * merged with anything local. Dropped by a local attempt (mergeEntry makes
   * a fresh entry), set again by the next server answer.
   */
  serverStatus?: ActivityStatus;
  serverBestPercentage?: number;
  /**
   * Module quiz only. `syncSeq` counts, per entry, every local attempt and
   * every time its result left the offline queue; `awaitingSync` is true from
   * an attempt until its result leaves the queue (accepted, or dropped as
   * rejected). A steps request notes `syncSeq` when it starts, and its answer
   * counts as the server's truth only if the entry is not awaiting a sync and
   * the counter has not moved since: nothing here reads a clock. Both persist
   * with the slice; an in-flight request does not survive a restart, so a
   * counter restored from disk is never compared with a stale capture.
   */
  syncSeq?: number;
  awaitingSync?: boolean;
}

interface ActivityProgressState {
  // Keyed by userId (schooluserid), then by activity id (lessonlearningid /
  // lessonpracticeid / lessonquizid — UUIDs, unique across activity types).
  byUser: Record<string, Record<string, ActivityProgressEntry>>;
}

const initialState: ActivityProgressState = {
  byUser: {},
};

// done > inProgress > todo. Both server and local writes only move an
// activity's status/progress forward — see the module doc for why (a pass
// stops new attempt rows server-side; `viewed` only increments; a queued
// offline result can flush after a fresher optimistic local write lands).
const STATUS_RANK: Record<ActivityStatus, number> = {
  todo: 0,
  inProgress: 1,
  done: 2,
};

interface MergeEntryOptions {
  questionCount?: number;
  bestPercentage?: number | null;
}

function mergeEntry(
  existing: ActivityProgressEntry | undefined,
  status: ActivityStatus,
  progress: number | undefined,
  options?: MergeEntryOptions,
): ActivityProgressEntry {
  const roundedProgress =
    progress !== undefined ? Math.round(progress) : undefined;
  const questionCount_ = options?.questionCount ?? existing?.questionCount;
  // A score of 0 is a real score (a failed attempt), so only null/undefined
  // mean "not known"; the best of what is known wins.
  const incomingBest =
    options?.bestPercentage != null
      ? Math.round(options.bestPercentage)
      : undefined;
  const bestPercentage_ =
    incomingBest !== undefined && existing?.bestPercentage !== undefined
      ? Math.max(incomingBest, existing.bestPercentage)
      : incomingBest ?? existing?.bestPercentage;
  const best = bestPercentage_ !== undefined ? { bestPercentage: bestPercentage_ } : {};
  if (!existing) {
    return {
      status,
      progress: roundedProgress,
      questionCount: questionCount_,
      ...best,
    };
  }
  const status_ =
    STATUS_RANK[status] > STATUS_RANK[existing.status]
      ? status
      : existing.status;
  const existingProgress = existing.progress ?? 0;
  const incomingProgress = roundedProgress ?? 0;
  const progress_ = Math.max(existingProgress, incomingProgress);
  return {
    status: status_,
    progress: progress_ > 0 ? progress_ : undefined,
    questionCount: questionCount_,
    ...best,
  };
}

// Shared by mergeServer (one lesson) and mergeServerLevel (every lesson in
// a level, one response object per lesson) — same per-item merge, just a
// different-shaped source. Mutates `userEntries` in place (called from
// inside an Immer draft) and returns it for convenience.
function applyActivitySnapshot(
  userEntries: Record<string, ActivityProgressEntry>,
  response: Pick<LessonActivityProgress, 'learnings' | 'practices' | 'quizzes'>,
): Record<string, ActivityProgressEntry> {
  response.learnings?.forEach(item => {
    userEntries[item.lessonlearningid] = mergeEntry(
      userEntries[item.lessonlearningid],
      item.status,
      item.progress_percentage,
    );
  });
  response.practices?.forEach(item => {
    userEntries[item.lessonpracticeid] = mergeEntry(
      userEntries[item.lessonpracticeid],
      item.status,
      undefined,
      { questionCount: item.question_count },
    );
  });
  response.quizzes?.forEach(item => {
    userEntries[item.lessonquizid] = mergeEntry(
      userEntries[item.lessonquizid],
      item.status,
      undefined,
      { questionCount: item.question_count },
    );
  });
  return userEntries;
}

export const activityProgressSlice = createSlice({
  name,
  initialState,
  reducers: {
    // Merges a full server snapshot for a lesson into the store, one entry
    // per activity id, never downgrading an activity already tracked.
    mergeServer: (
      state,
      action: PayloadAction<{
        userId: string;
        response: LessonActivityProgress;
      }>,
    ) => {
      const { userId, response } = action.payload;
      const userEntries = applyActivitySnapshot(
        state.byUser[userId] ?? {},
        response,
      );
      state.byUser[userId] = userEntries;
    },
    // Sibling of mergeServer for the multi-lesson lesson/level/:id/steps
    // response (see useLevelSteps): applies the same never-downgrade merge
    // across every lesson's items in one dispatch, instead of one call per
    // lesson.
    mergeServerLevel: (
      state,
      action: PayloadAction<{
        userId: string;
        response: LevelSteps;
        /** The module quiz entry's `syncSeq` when the request began (0 if none). */
        seenSyncSeq?: number;
      }>,
    ) => {
      const { userId, response, seenSyncSeq } = action.payload;
      let userEntries = state.byUser[userId] ?? {};
      response.lessons?.forEach(lesson => {
        userEntries = applyActivitySnapshot(userEntries, lesson);
      });
      // The module quiz has no id of its own: its entry is keyed by the
      // levelid (a UUID, so it cannot clash with a lesson activity's).
      if (response.levelquiz && response.levelid) {
        const prior = userEntries[response.levelid];
        userEntries[response.levelid] = mergeEntry(
          userEntries[response.levelid],
          response.levelquiz.status,
          undefined,
          {
            questionCount: response.levelquiz.question_count,
            bestPercentage: response.levelquiz.best_percentage,
          },
        );
        const entry = userEntries[response.levelid];
        if (prior?.syncSeq !== undefined) entry.syncSeq = prior.syncSeq;
        if (prior?.awaitingSync !== undefined)
          entry.awaitingSync = prior.awaitingSync;
        // An answer begun while a result was unsent, or before a later
        // attempt or sync, cannot know about it: it does not count, and what
        // an earlier counting answer wrote stays.
        const authoritative =
          prior?.awaitingSync !== true &&
          (seenSyncSeq ?? 0) === (prior?.syncSeq ?? 0);
        if (authoritative) {
          const serverBest = response.levelquiz.best_percentage;
          entry.serverStatus = response.levelquiz.status;
          if (serverBest != null)
            entry.serverBestPercentage = Math.round(serverBest);
        } else {
          if (prior?.serverStatus !== undefined)
            entry.serverStatus = prior.serverStatus;
          if (prior?.serverBestPercentage !== undefined)
            entry.serverBestPercentage = prior.serverBestPercentage;
        }
      }
      state.byUser[userId] = userEntries;
    },
    // A module quiz result has left the offline queue (the server took it, or
    // refused it for good). Answers fetched from now on reflect the server's
    // own view of it, so they may replace the local value again.
    markModuleQuizSynced: (
      state,
      action: PayloadAction<{ userId: string; levelId: string }>,
    ) => {
      const { userId, levelId } = action.payload;
      const entry = state.byUser[userId]?.[levelId];
      if (entry) {
        entry.syncSeq = (entry.syncSeq ?? 0) + 1;
        entry.awaitingSync = false;
        // Whatever the server last said predates this sync (another attempt
        // may still have been queued behind it): only an answer begun from
        // now on may set these again.
        delete entry.serverStatus;
        delete entry.serverBestPercentage;
      }
    },
    // Optimistic local write (quiz submit, practice submit, learning video
    // progress). Same never-downgrade merge rule as mergeServer.
    markLocal: (
      state,
      action: PayloadAction<{
        userId: string;
        activityId: string;
        status: ActivityStatus;
        progress?: number;
        /** Module quiz: the attempt's score, kept if it is the best so far. */
        bestPercentage?: number;
      }>,
    ) => {
      const { userId, activityId, status, progress, bestPercentage } =
        action.payload;
      const userEntries = state.byUser[userId] ?? {};
      const before = userEntries[activityId];
      userEntries[activityId] = mergeEntry(
        userEntries[activityId],
        status,
        progress,
        bestPercentage !== undefined ? { bestPercentage } : undefined,
      );
      if (bestPercentage !== undefined) {
        // A module quiz attempt: guard the entry until its result is synced.
        userEntries[activityId].syncSeq = (before?.syncSeq ?? 0) + 1;
        userEntries[activityId].awaitingSync = true;
      }
      // (mergeEntry builds a fresh entry, so a local attempt, being newer
      // than the server's last answer, drops serverStatus and
      // serverBestPercentage until the next server answer sets them again.)
      state.byUser[userId] = userEntries;
    },
  },
});

export const getActivityProgressByUser = (state: RootState) =>
  state.activityProgress.byUser;

export const ActivityProgressActions = activityProgressSlice.actions;
