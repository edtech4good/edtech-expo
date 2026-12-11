import { getSelectedLanguage } from './SettingSlice';
import {
  memoByRef,
  memoList,
  overlayLesson,
  overlayOne,
  overlayRows,
  overlayUnit,
} from '@/transforms/Content';
import { Lesson, Level, LevelDescription } from '@/models';
import { createSlice } from '@reduxjs/toolkit';
import { RootState } from '../Store';
import { clearAllData } from '../CommonAction';

interface Props {
  lessons: Lesson[];
  level: LevelDescription | undefined;
  hasQuiz: boolean;
  /**
   * The levelid whose lessons `lessons` holds, set when its fetch succeeds
   * (even for a level with no lessons, or with `level` null: the server sends
   * no level row when the level has no quiz). Not the same as `level`.
   */
  loadedLevelId: string | undefined;
  selectedLesson: Lesson | undefined;
}

const name = 'level';

const initialState: Props = {
  lessons: [],
  level: undefined,
  hasQuiz: false,
  loadedLevelId: undefined,
  selectedLesson: undefined,
};

export const levelSlice = createSlice({
  name,
  initialState,
  reducers: {
    updateLevel: (state, action: { type: string; payload: Level }) => {
      const { lesson, level, level_has_quiz } = action.payload;
      state.hasQuiz = level_has_quiz;
      state.lessons = lesson;
      state.level = level;
      return state;
    },
    lessonsLoaded: (state, action: { type: string; payload: string }) => {
      state.loadedLevelId = action.payload;
    },
    clear: () => initialState,
  },
  extraReducers: builder => {
    // A logout must not leave this learner's list for the next learner.
    builder.addCase(clearAllData, () => initialState);
  },
});

const overlayLessons = memoList<Lesson>(overlayLesson);
const overlayLevelState = memoByRef((level: RootState['level'], language: string) => ({
  ...level,
  lessons: overlayRows(overlayLessons, level.lessons, language),
  level: overlayOne(overlayUnit, level.level, language),
  selectedLesson: overlayOne(overlayLesson, level.selectedLesson, language),
}));
export const getLevel = (state: RootState) =>
  overlayLevelState(state.level, getSelectedLanguage(state));

export const LevelActions = levelSlice.actions;
