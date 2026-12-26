import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { configureStore } from '@reduxjs/toolkit';
import { createLogger } from 'redux-logger';
import {
  persistStore,
  createTransform,
  FLUSH,
  REHYDRATE,
  PAUSE,
  PERSIST,
  PURGE,
  REGISTER,
} from 'redux-persist';

import { buildRootReducer } from './rootPersist';
import { tabStorage } from './teacherPagesPersist';
import { authenticationSlice } from './slices';
import { setAccessToken } from '@/services/secureToken';

const logger = createLogger({
  duration: true,
  timestamp: true,
});

// accessToken lives in expo-secure-store, not AsyncStorage — this transform
// strips it from the authentication slice before it's written to disk. The
// inbound side also doubles as a one-time, quiet migration: an install that
// persisted an accessToken before this change moves it into SecureStore on
// its next rehydrate, and it's dropped from the state redux-persist merges
// in (so it never gets written back to AsyncStorage either).
const authTransform = createTransform(
  (inboundState: any) => {
    const { accessToken, ...rest } = inboundState || {};
    return rest;
  },
  (outboundState: any) => {
    if (outboundState?.accessToken) {
      setAccessToken(outboundState.accessToken).catch(() => {});
    }
    const { accessToken, ...rest } = outboundState || {};
    return rest;
  },
  { whitelist: [authenticationSlice.name] },
);

// Root blob (whitelisted slices) plus the quiz cache under its own key; see
// rootPersist.ts, where the timeout reasoning lives. The teacher's answers
// last as long as the session: on the web that is the tab's.
const persistedReducer = buildRootReducer(
  AsyncStorage,
  [authTransform],
  Platform.OS === 'web' ? tabStorage() : AsyncStorage,
);

export const store = configureStore({
  reducer: persistedReducer,
  devTools: __DEV__,
  middleware: getDefaultMiddleware => {
    const middleware = getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
      },
    });
    return __DEV__ ? middleware.concat(logger) : middleware;
  },
});

export const persistor = persistStore(store);
// Infer the `RootState` and `AppDispatch` types from the store itself
export type RootState = ReturnType<typeof store.getState>;
// Inferred type: {posts: PostsState, comments: CommentsState, users: UsersState}
export type AppDispatch = typeof store.dispatch;
