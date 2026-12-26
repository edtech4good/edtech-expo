import { useFocusEffect } from 'expo-router';
import { Component, ReactNode, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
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
 * when it is looked at again. Should that message itself fail to draw, nothing
 * is drawn in the page's place: what is around it stays, and coming back to the
 * page tries again.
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
  /**
   * 'caught': something threw, and what comes next is not yet decided. 'nothing':
   * the message of a failed page threw too.
   */
  step: 'drawing' | 'caught' | 'failed' | 'nothing';
}

class Catch extends Component<CatchProps, CatchState> {
  state: CatchState = { step: 'drawing' };
  /** The message of a failed page has been drawn and the page not tried since. */
  private saidSo = false;

  static getDerivedStateFromError(): CatchState {
    return { step: 'caught' };
  }

  componentDidCatch() {
    // Once only: forgetting leaves nothing that was read from the device.
    const again = keptFromBefore();
    forget();
    // The message is a child too: drawing it again would go round and round.
    if (this.saidSo) this.setState({ step: 'nothing' });
    else this.setState({ step: again ? 'drawing' : 'failed' });
  }

  retry = () => {
    forget();
    this.setState({ step: 'drawing' });
  };

  /** Retry, for a page that failed. */
  lookedAtAgain() {
    const { step } = this.state;
    if (step === 'failed' || step === 'nothing') this.retry();
  }

  render() {
    const { step } = this.state;
    if (step === 'drawing') {
      this.saidSo = false;
      return this.props.children;
    }
    if (step !== 'failed') return null;
    this.saidSo = true;
    return this.props.failed(this.retry);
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
 * The heading of a page of the menu, as the page itself has it: drawn where
 * there is no header bar (PageTitle), in the page's own measures.
 */
function UnderHeading({ section, children }: { section: TeacherSection; children: ReactNode }) {
  const { t } = useTranslation();
  const { isCorporate } = useDesign();
  const theme = useTheme();
  const frame = usePageFrame();
  const title = {
    class: isCorporate ? 'teacher.nav.cohort' : 'teacher.nav.class',
    learners: 'teacher.nav.learners',
    scores: 'teacher.nav.scores',
  }[section];
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={frame.scroll}>
      <View style={frame.content}>
        <PageTitle title={t(title)} />
        {children}
      </View>
    </ScrollView>
  );
}

function FailedDetail({ parent, onRetry }: { parent: TeacherParent; onRetry: () => void }) {
  const { back } = useTeacherBack(parent);
  return <Failed onRetry={onRetry} onBack={back} />;
}

export default function TeacherPageBoundary({
  section,
  parent,
  children,
}: {
  /** A page of the menu, for its heading. */
  section?: TeacherSection;
  /** A detail page: where its Back goes. */
  parent?: TeacherParent;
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
      failed={retry => {
        if (parent) return <FailedDetail parent={parent} onRetry={retry} />;
        const message = <Failed onRetry={retry} />;
        return section ? <UnderHeading section={section}>{message}</UnderHeading> : message;
      }}>
      {children}
    </Catch>
  );
}
