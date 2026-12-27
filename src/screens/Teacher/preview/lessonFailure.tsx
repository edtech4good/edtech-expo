import { Component, createContext, ReactNode, useCallback, useContext, useRef } from 'react';

import _ from 'lodash';
import { useStore } from 'react-redux';

import type { RootState } from '@/redux';
import { LessonCacheActions } from '@/redux/slices';

/*
 * A lesson is drawn from the copy kept on the device before the server answers,
 * so Retry after a lesson that could not be drawn must drop that copy first.
 * Only then: everybody who uses the device shares the copies, and learners need
 * them without a connection. Which page threw is noted here as it throws; the
 * router says the preview's first page for any of them by the time the message
 * stands.
 */

const Failed = createContext<(lessonid: string) => void>(() => undefined);
export const LessonFailedProvider = Failed.Provider;

/** For the layout: what the lesson's page tells, and what Retry does first. */
export function useDropFailedLesson() {
  const store = useStore<RootState>();
  const broken = useRef<{ id: string; copy: unknown }>();
  const failed = useCallback((id: string) => {
    broken.current = { id, copy: store.getState().lessonCache.byId[id] };
  }, [store]);
  const beforeRetry = useCallback(() => {
    const was = broken.current;
    broken.current = undefined;
    // A right answer may have come since the page threw: that copy stays.
    if (was && _.isEqual(store.getState().lessonCache.byId[was.id], was.copy))
      store.dispatch(LessonCacheActions.removeCachedLesson(was.id));
  }, [store]);
  return { failed, beforeRetry };
}

interface Props {
  onError: () => void;
  children: ReactNode;
}

/** Notes that what is inside threw, and lets the error go on to the boundary above. */
class Note extends Component<Props, { error?: unknown }> {
  state: { error?: unknown } = {};

  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  render() {
    if (this.state.error) {
      this.props.onError();
      throw this.state.error;
    }
    return this.props.children;
  }
}

/** Around the lesson's own page. */
export function NoteLessonFailure({
  lessonid,
  children,
}: {
  lessonid?: string;
  children: ReactNode;
}) {
  const failed = useContext(Failed);
  return <Note onError={() => lessonid && failed(lessonid)}>{children}</Note>;
}
