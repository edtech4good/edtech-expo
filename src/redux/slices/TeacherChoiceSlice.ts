import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '../Store';
import { clearAllData } from '../CommonAction';

/**
 * What the teacher chose: the class, the module, and the order of the list of
 * learners. Ids only, and persisted, so a reload keeps the class.
 */

export type TeacherSort = 'name' | 'look' | 'progress' | 'active';

export interface TeacherChoiceState {
  classId: string | null;
  levelId: string | null;
  sort: TeacherSort;
}

const initialState: TeacherChoiceState = { classId: null, levelId: null, sort: 'name' };

export const teacherChoiceSlice = createSlice({
  name: 'teacherChoice',
  initialState,
  reducers: {
    chooseClass: (state, action: PayloadAction<string | null>) => {
      state.classId = action.payload;
    },
    chooseLevel: (state, action: PayloadAction<string | null>) => {
      state.levelId = action.payload;
    },
    chooseSort: (state, action: PayloadAction<TeacherSort>) => {
      state.sort = action.payload;
    },
  },
  extraReducers: builder => {
    builder.addCase(clearAllData, () => initialState);
  },
});

export const getTeacherChoice = (state: RootState): TeacherChoiceState =>
  state.teacherChoice ?? initialState;

export const TeacherChoiceActions = teacherChoiceSlice.actions;
