import { combineReducers, Reducer } from 'redux';
import {
  authenticationSlice,
  courseSlice,
  lessonSlice,
  levelSlice,
  librarySlice,
  selectionSlice,
  settingSlice,
  subjectSlice,
  unitSlice,
} from './slices';
import { resultSlice } from './slices/ResultSlice';
import { pendingResultSlice } from './slices/PendingResultSlice';
import { activityProgressSlice } from './slices/ActivityProgressSlice';
import { lessonCacheSlice } from './slices/LessonCacheSlice';
import { practiceCacheSlice, quizCacheSlice } from './slices/QuizCacheSlice';
import { listCacheSlice } from './slices/ListCacheSlice';
import { levelStepsSlice } from './slices/LevelStepsSlice';
import { progressSlice } from './slices/ProgressSlice';
import { awardsSlice } from './slices/AwardsSlice';
import { awardSheetSlice } from './slices/AwardSheetSlice';
import { certificatesSlice } from './slices/CertificatesSlice';
import { teacherPagesSlice } from './slices/TeacherPagesSlice';
import { teacherChoiceSlice } from './slices/TeacherChoiceSlice';

/**
 * The root reducer. `quizCacheReducer`, `listCacheReducer`, `practiceCacheReducer`
 * and `teacherPagesReducer` are the plain slice reducers unless the store hands
 * in ones wrapped to persist under their own keys (rootPersist.ts).
 */
export const buildReducers = (
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  quizCacheReducer: Reducer<any, any> = quizCacheSlice.reducer,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  listCacheReducer: Reducer<any, any> = listCacheSlice.reducer,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  practiceCacheReducer: Reducer<any, any> = practiceCacheSlice.reducer,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  teacherPagesReducer: Reducer<any, any> = teacherPagesSlice.reducer,
) =>
  combineReducers({
    [authenticationSlice.name]: authenticationSlice.reducer,
    [courseSlice.name]: courseSlice.reducer,
    [lessonSlice.name]: lessonSlice.reducer,
    [lessonCacheSlice.name]: lessonCacheSlice.reducer,
    [quizCacheSlice.name]: quizCacheReducer,
    [practiceCacheSlice.name]: practiceCacheReducer,
    [listCacheSlice.name]: listCacheReducer,
    [levelSlice.name]: levelSlice.reducer,
    [settingSlice.name]: settingSlice.reducer,
    [subjectSlice.name]: subjectSlice.reducer,
    [unitSlice.name]: unitSlice.reducer,
    [resultSlice.name]: resultSlice.reducer,
    [selectionSlice.name]: selectionSlice.reducer,
    [pendingResultSlice.name]: pendingResultSlice.reducer,
    [activityProgressSlice.name]: activityProgressSlice.reducer,
    [levelStepsSlice.name]: levelStepsSlice.reducer,
    [librarySlice.name]: librarySlice.reducer,
    [progressSlice.name]: progressSlice.reducer,
    [awardsSlice.name]: awardsSlice.reducer,
    [certificatesSlice.name]: certificatesSlice.reducer,
    // Not persisted (see AwardSheetSlice and persistWhitelist.ts).
    [awardSheetSlice.name]: awardSheetSlice.reducer,
    // Under its own key, never in the root blob: it holds learners' names.
    [teacherPagesSlice.name]: teacherPagesReducer,
    [teacherChoiceSlice.name]: teacherChoiceSlice.reducer,
  });

export const combinedReducers = buildReducers();
