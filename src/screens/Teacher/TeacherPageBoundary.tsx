import { useFocusEffect } from 'expo-router';
import { Component, ReactNode, useCallback, useRef } from 'react';

import ContentUnavailable from '@/components/ui/ContentUnavailable';
import { store } from '@/redux';
import { TeacherPagesActions } from '@/redux/slices';
import type { TeacherEntry } from '@/redux/slices/TeacherPagesSlice';

import { useTeacherBack, type TeacherParent } from './TeacherBackButton';

/**
 * Around each teacher's page that shows answers (app/(app)/teacher), inside the
 * offline banner: a page that cannot be drawn from what it was given takes
 * only itself away, never the header, the menu, the tabs or sign-out. What is
 * kept of the teacher's answers is forgotten, on the device too, so that the
 * next start does not meet the same answer again.
 *
 * A page that was drawn from an answer read from the device is drawn again by
 * itself, once; it then asks as on a first visit. Otherwise it says it cannot
 * be shown, with Retry, and Back on a detail page (`parent`). It tries again
 * when it is looked at again.
 */

const forget = () => {
  store.dispatch(TeacherPagesActions.drop());
};

/** Whether an answer is shown that was read from the device and not answered since. */
const keptFromBefore = () =>
  Object.values<TeacherEntry>(store.getState().teacherPages.entries).some(
    entry => entry.restored,
  );

interface CatchProps {
  children: ReactNode;
  failed: (retry: () => void) => ReactNode;
}

interface CatchState {
  /** 'caught': the page threw, and what comes next is not yet decided. */
  step: 'drawing' | 'caught' | 'failed';
}

class Catch extends Component<CatchProps, CatchState> {
  state: CatchState = { step: 'drawing' };

  static getDerivedStateFromError(): CatchState {
    return { step: 'caught' };
  }

  componentDidCatch() {
    // Once only: forgetting leaves nothing that was read from the device.
    const again = keptFromBefore();
    forget();
    this.setState({ step: again ? 'drawing' : 'failed' });
  }

  retry = () => {
    forget();
    this.setState({ step: 'drawing' });
  };

  /** Retry, for a page that failed. */
  lookedAtAgain() {
    if (this.state.step === 'failed') this.retry();
  }

  render() {
    const { step } = this.state;
    if (step === 'drawing') return this.props.children;
    return step === 'failed' ? this.props.failed(this.retry) : null;
  }
}

function Failed({ onRetry, onBack }: { onRetry: () => void; onBack?: () => void }) {
  return (
    <ContentUnavailable
      testIDPrefix="teacher-unavailable"
      reason="unavailable"
      onRetry={onRetry}
      onBack={onBack}
    />
  );
}

function FailedDetail({ parent, onRetry }: { parent: TeacherParent; onRetry: () => void }) {
  const { back } = useTeacherBack(parent);
  return <Failed onRetry={onRetry} onBack={back} />;
}

export default function TeacherPageBoundary({
  parent,
  children,
}: {
  /** A detail page: where its Back goes. */
  parent?: TeacherParent;
  children: ReactNode;
}) {
  const page = useRef<Catch>(null);
  // This runs when the page gets focus, not while it keeps it: a page that fails
  // while it is looked at waits for Retry.
  useFocusEffect(useCallback(() => page.current?.lookedAtAgain(), []));
  return (
    <Catch
      ref={page}
      failed={retry =>
        parent ? (
          <FailedDetail parent={parent} onRetry={retry} />
        ) : (
          <Failed onRetry={retry} />
        )
      }>
      {children}
    </Catch>
  );
}
