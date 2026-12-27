import { useFocusEffect } from 'expo-router';
import { Component, ReactNode, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from 'styled-components/native';

import ContentUnavailable from '@/components/ui/ContentUnavailable';
import { store } from '@/redux';
import { TeacherPagesActions } from '@/redux/slices';
import type { TeacherEntry } from '@/redux/slices/TeacherPagesSlice';
import { useDesign } from '@/services';

import { PageTitle, usePageFrame } from './parts/TeacherPage';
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
 * be shown, with Retry, under the page's own heading where it has one
 * (`section`), and with Back on a detail page (`parent`). It tries again
 * when it is looked at again. The message has a boundary of its own: should it
 * fail too, nothing is drawn in the page's place, what is around it stays, and
 * coming back to the page tries again.
 *
 * Around the pages a teacher looks at as learners see them (`wholePage`): they
 * are not drawn from the teacher's answers, so nothing is forgotten and the
 * message comes at once, and they take their header with them, so it leaves the
 * phone's own bar free.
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
  /** Not drawn from the kept answers: nothing to forget, nothing to try again. */
  wholePage?: boolean;
  beforeRetry?: () => void;
  children: ReactNode;
  failed: (retry: () => void) => ReactNode;
}

interface CatchState {
  /** 'caught': the page threw, and what comes next is not yet decided. */
  step: 'drawing' | 'caught' | 'failed';
}

/**
 * Around the message of a failed page, so that a failure of its own never
 * reaches the page's boundary, which would have nothing left to draw. A new one
 * each time the page fails.
 */
class OrNothing extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

class Catch extends Component<CatchProps, CatchState> {
  state: CatchState = { step: 'drawing' };

  static getDerivedStateFromError(): CatchState {
    return { step: 'caught' };
  }

  componentDidCatch() {
    if (this.props.wholePage) {
      this.setState({ step: 'failed' });
      return;
    }
    // Once only: forgetting leaves nothing that was read from the device.
    const again = keptFromBefore();
    forget();
    this.setState({ step: again ? 'drawing' : 'failed' });
  }

  retry = () => {
    this.props.beforeRetry?.();
    if (!this.props.wholePage) forget();
    this.setState({ step: 'drawing' });
  };

  /** Retry, for a page that failed. */
  lookedAtAgain() {
    // Such a page starts anew each time it is opened.
    if (this.props.wholePage) return;
    if (this.state.step === 'failed') this.retry();
  }

  render() {
    const { step } = this.state;
    if (step === 'drawing') return this.props.children;
    return step === 'failed' ? <OrNothing>{this.props.failed(this.retry)}</OrNothing> : null;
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

/** A page of the menu: which one. */
export type TeacherSection = 'class' | 'learners' | 'scores';

/**
 * The message of a failed page where the page's own states are: in its measures,
 * in a scroller, and on a page of the menu under its heading, drawn where there
 * is no header bar (PageTitle).
 */
function UnderHeading({ section, children }: { section?: TeacherSection; children: ReactNode }) {
  const { t } = useTranslation();
  const { isCorporate } = useDesign();
  const theme = useTheme();
  const frame = usePageFrame();
  const titles = {
    class: isCorporate ? 'teacher.nav.cohort' : 'teacher.nav.class',
    learners: 'teacher.nav.learners',
    scores: 'teacher.nav.scores',
  };
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={frame.scroll}>
      <View style={frame.content}>
        {section && <PageTitle title={t(titles[section])} />}
        {children}
      </View>
    </ScrollView>
  );
}

function FailedDetail({ parent, onRetry }: { parent: TeacherParent; onRetry: () => void }) {
  const { back } = useTeacherBack(parent);
  return <Failed onRetry={onRetry} onBack={back} />;
}

/** Below the phone's own bar, where no header is left to keep it free. */
function BelowPhoneBar({ children }: { children: ReactNode }) {
  const { top } = useSafeAreaInsets();
  const theme = useTheme();
  return (
    <View style={{ flex: 1, paddingTop: top, backgroundColor: theme.colors.background }}>
      {children}
    </View>
  );
}

export default function TeacherPageBoundary({
  section,
  parent,
  wholePage,
  beforeRetry,
  children,
}: {
  /** A page of the menu, for its heading. */
  section?: TeacherSection;
  /** A detail page: where its Back goes. */
  parent?: TeacherParent;
  /** Takes the header with it, and is not drawn from the teacher's answers. */
  wholePage?: boolean;
  /** What Retry does before the page is drawn again. */
  beforeRetry?: () => void;
  children: ReactNode;
}) {
  const page = useRef<Catch>(null);
  // expo-router runs this when the page gets focus, and first one render after
  // the page is on screen. So a page that fails as it is opened is tried once
  // more by itself; one that fails later, while it is looked at, waits for Retry.
  useFocusEffect(useCallback(() => page.current?.lookedAtAgain(), []));
  return (
    <Catch
      ref={page}
      wholePage={wholePage}
      beforeRetry={beforeRetry}
      failed={retry => {
        const message = (
          <UnderHeading section={section}>
            {parent ? (
              <FailedDetail parent={parent} onRetry={retry} />
            ) : (
              <Failed onRetry={retry} />
            )}
          </UnderHeading>
        );
        return wholePage ? <BelowPhoneBar>{message}</BelowPhoneBar> : message;
      }}>
      {children}
    </Catch>
  );
}
