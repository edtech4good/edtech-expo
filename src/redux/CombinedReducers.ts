import { combineReducers, Reducer } from 'redux';
import {
  authenticationSlice,
  courseSlice,
  lessonSlice,
  levelSlice,
  librarySlice,
  selectionSlice,
  settingSlice,
  standardSlice,
  subjectSlice,
  unitSlice,
} from './slices';
import { resultSlice } from './slices/ResultSlice';
import { pendingResultSlice } from './slices/PendingResultSlice';
import { activityProgressSlice } from './slices/ActivityProgressSlice';
import { lessonCacheSlice } from './slices/LessonCacheSlice';
import { quizCacheSlice } from './slices/QuizCacheSlice';
import { levelStepsSlice } from './slices/LevelStepsSlice';
import { progressSlice } from './slices/ProgressSlice';
import { awardsSlice } from './slices/AwardsSlice';
import { awardSheetSlice } from './slices/AwardSheetSlice';
import { certificatesSlice } from './slices/CertificatesSlice';

/**
 * The root reducer. `quizCacheReducer` is the plain slice reducer unless the
 * store hands in one wrapped to persist under its own key (Store.ts).
 */
export const buildReducers = (
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  quizCacheReducer: Reducer<any, any> = quizCacheSlice.reducer,
) =>
  combineReducers({
    [authenticationSlice.name]: authenticationSlice.reducer,
    [courseSlice.name]: courseSlice.reducer,
    [lessonSlice.name]: lessonSlice.reducer,
    [lessonCacheSlice.name]: lessonCacheSlice.reducer,
    [quizCacheSlice.name]: quizCacheReducer,
    [levelSlice.name]: levelSlice.reducer,
    [settingSlice.name]: settingSlice.reducer,
    [subjectSlice.name]: subjectSlice.reducer,
    [unitSlice.name]: unitSlice.reducer,
    [resultSlice.name]: resultSlice.reducer,
    [selectionSlice.name]: selectionSlice.reducer,
    [standardSlice.name]: standardSlice.reducer,
    [pendingResultSlice.name]: pendingResultSlice.reducer,
    [activityProgressSlice.name]: activityProgressSlice.reducer,
    [levelStepsSlice.name]: levelStepsSlice.reducer,
    [librarySlice.name]: librarySlice.reducer,
    [progressSlice.name]: progressSlice.reducer,
    [awardsSlice.name]: awardsSlice.reducer,
    [certificatesSlice.name]: certificatesSlice.reducer,
    // Not persisted (see AwardSheetSlice and persistWhitelist.ts).
    [awardSheetSlice.name]: awardSheetSlice.reducer,
  });

export const combinedReducers = buildReducers();
