import { createSlice } from '@reduxjs/toolkit';
import { RootState } from '../Store';
import { Profile } from '@/models';
import { clearAllData } from '../CommonAction';
import { isLearner } from '../../services/session';

interface Props {
  accessToken?: string;
  profile?: Profile;
}

const name = 'authentication';

const initialState: Props = {
  accessToken: '',
  profile: undefined,
};

export const authenticationSlice = createSlice({
  name,
  initialState,
  reducers: {
    updateAccessToken: (state, action: { type: string; payload: Props }) => {
      state.accessToken = action.payload.accessToken;
      state.profile = action.payload.profile;
      return state;
    },
  },
  extraReducers: builder => {
    builder.addCase(clearAllData, () => initialState);
  },
});

export const getAccessToken = (state: RootState) =>
  state.authentication.accessToken;

export const getProfile = (state: RootState) => state.authentication.profile;

/**
 * The signed-in learner's id, and null for anybody else (staff, nobody). What
 * records a learner's work (marks, progress) goes by this, not by the profile,
 * so that nothing a teacher opens is recorded.
 */
export const getLearnerId = (state: RootState) => {
  const profile = state.authentication.profile;
  return profile && isLearner(profile) ? profile.schooluserid : null;
};

export const AuthenticationActions = authenticationSlice.actions;
