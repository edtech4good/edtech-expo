import { combineReducers } from 'redux';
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

export const combinedReducers = combineReducers({
  [authenticationSlice.name]: authenticationSlice.reducer,
  [courseSlice.name]: courseSlice.reducer,
  [lessonSlice.name]: lessonSlice.reducer,
  [lessonCacheSlice.name]: lessonCacheSlice.reducer,
  [quizCacheSlice.name]: quizCacheSlice.reducer,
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
