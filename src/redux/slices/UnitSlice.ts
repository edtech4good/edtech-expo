import { getSelectedLanguage } from './SettingSlice';
import { memoList, overlayRows, overlayUnit } from '@/transforms/Content';
import { Unit } from '@/models';
import { createSlice } from '@reduxjs/toolkit';
import { RootState } from '../Store';
import { clearAllData } from '../CommonAction';
import _ from 'lodash';

interface Props {
  units: Unit[];
  selectedUnit: Unit | undefined;
}

const name = 'unit';

const initialState: Props = {
  units: [],
  selectedUnit: undefined,
};

export const unitSlice = createSlice({
  name,
  initialState,
  reducers: {
    updateUnit: (state, action) => {
      state.units = _.sortBy(_.get(action, 'payload', []), 'levelorder');
      return state;
    },
    clear: () => initialState,
  },
  extraReducers: builder => {
    // A logout must not leave this learner's list for the next learner.
    builder.addCase(clearAllData, () => initialState);
  },
});

const overlayUnits = memoList<Unit>(overlayUnit);
export const getUnits = (state: RootState) =>
  overlayRows(overlayUnits, state.unit.units, getSelectedLanguage(state));

export const UnitActions = unitSlice.actions;
