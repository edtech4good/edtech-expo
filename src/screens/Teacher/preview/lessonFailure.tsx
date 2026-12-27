import { Component, createContext, ReactNode, useCallback, useContext, useRef } from 'react';

import { useAppDispatch } from '@/redux';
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
  const dispatch = useAppDispatch();
  const lessonid = useRef<string>();
  const failed = useCallback((id: string) => {
    lessonid.current = id;
  }, []);
  const beforeRetry = useCallback(() => {
    if (lessonid.current)
      dispatch(LessonCacheActions.removeCachedLesson(lessonid.current));
    lessonid.current = undefined;
  }, [dispatch]);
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
