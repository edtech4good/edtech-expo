/**
 * The corporate question shell scored at the end (the module quiz), rendered:
 * a quiz question with `scoreAtEnd` shows no result at all, records the answer
 * and moves on in one press, names its button Next (Finish on the last
 * question) and refuses a second press. Beside it, the same question without
 * `scoreAtEnd` (the lesson quiz) behaves as it always has: Submit, then the
 * result strip, then Next.
 *
 * Renders the REAL CorporateQuestionShell and McqTextBody over react-native-web
 * (see src/components/ui/__tests__/a11yHarness.ts). Taps are given to the
 * components' own onPress handlers, after the shell's anti-double-tap window.
 *
 * Plain script run by `tsx` (package.json `test:modulequiz`). Exits non-zero
 * on the first failure.
 */
import React from 'react';
import { act, assert, check, done, extra, h, render } from '../../../../components/ui/__tests__/a11yHarness';
import type { ReactTestRenderer } from '../../../../components/ui/__tests__/a11yHarness';
import { choiceQuestion } from '../../../../transforms/__tests__/contentFixtures';

extra['react-native-safe-area-context'] = {
  __esModule: true,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
};
extra['@react-navigation/bottom-tabs'] = {
  __esModule: true,
  BottomTabBarHeightContext: React.createContext(undefined),
};
const Shell = () => require('../CorporateQuestionShell').default;
const Body = () => require('../McqTextBody').default;

type Props = {
  mode: 'quiz' | 'practice';
  scoreAtEnd?: boolean;
  currentQuestionIndex?: number;
  maxQuestion?: number;
};

function draw(p: Props) {
  const calls: Array<[string, ...unknown[]]> = [];
  const r: ReactTestRenderer = render(
    h(Shell(), {
      Body: Body(),
      question: choiceQuestion(),
      currentQuestionIndex: 1,
      maxQuestion: 3,
      onSubmit: (...a: unknown[]) => calls.push(['submit', ...a]),
      onContinue: () => calls.push(['continue']),
      hideRetry: p.mode === 'quiz',
      ...p,
    }),
  );
  return { r, calls };
}

// The shell ignores taps for 500 ms after a question appears; move the clock past it.
const realNow = Date.now;
const tapReady = () => {
  Date.now = () => realNow() + 5000;
};
const restore = () => {
  Date.now = realNow;
};

const firstOption = (r: ReactTestRenderer) =>
  r.root.findAll(
    n => typeof n.props?.testID === 'string' && /^answer-option-\d+$/.test(n.props.testID) && typeof n.props.onPress === 'function',
    { deep: false },
  )[0];
const footer = (r: ReactTestRenderer) =>
  r.root.findAll(n => typeof n.type !== 'string' && typeof n.props?.testID === 'string' && /^(footer-submit|result-next)$/.test(n.props.testID) && n.props.label !== undefined);
const strips = (r: ReactTestRenderer) => r.root.findAll(n => n.props?.testID === 'result-strip');

function answerAndSubmit(r: ReactTestRenderer) {
  tapReady();
  act(() => firstOption(r).props.onPress());
  const button = footer(r)[0];
  act(() => button.props.onPress());
}

check('lesson quiz (not scored at the end): Submit shows the result strip and waits for Next', () => {
  const { r, calls } = draw({ mode: 'quiz' });
  assert.equal(footer(r)[0].props.label, 'screen.practice.submitButton');
  answerAndSubmit(r);
  restore();
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], 'submit');
  assert.deepEqual(calls[0][5], { inlineResult: true });
  assert.equal(strips(r).length > 0, true, 'the strip shows the result');
  assert.equal(footer(r)[0].props.label, 'screen.practice.correctButton', 'Next appears');
  assert.ok(!calls.some(c => c[0] === 'continue'), 'it does not move on by itself');
});

check('scored at the end: one press records the answer and moves on, with no result shown', () => {
  const { r, calls } = draw({ mode: 'quiz', scoreAtEnd: true });
  answerAndSubmit(r);
  restore();
  assert.deepEqual(calls.map(c => c[0]), ['submit', 'continue'], 'submit, then continue, in that order');
  assert.equal(typeof calls[0][2], 'boolean', 'iscorrect is still recorded');
  assert.deepEqual(calls[0][5], { inlineResult: true });
  assert.equal(strips(r).length, 0, 'no result strip');
});

const marked = (r: ReactTestRenderer) => r.root.findAll(n => n.props?.marks != null && typeof n.type !== 'string');

check('scored at the end: the body is handed no marks (the lesson quiz\'s is, as the control)', () => {
  const lesson = draw({ mode: 'quiz' });
  answerAndSubmit(lesson.r);
  restore();
  assert.ok(marked(lesson.r).length > 0, 'control: the lesson quiz marks the answer');
  const { r } = draw({ mode: 'quiz', scoreAtEnd: true });
  answerAndSubmit(r);
  restore();
  assert.equal(strips(r).length, 0);
  assert.equal(marked(r).length, 0, 'the body is handed no marks');
});

check('scored at the end: the button reads Next, and Finish on the last question', () => {
  const mid = draw({ mode: 'quiz', scoreAtEnd: true, currentQuestionIndex: 2, maxQuestion: 3 });
  assert.equal(footer(mid.r)[0].props.label, 'screen.practice.correctButton');
  const last = draw({ mode: 'quiz', scoreAtEnd: true, currentQuestionIndex: 3, maxQuestion: 3 });
  assert.equal(footer(last.r)[0].props.label, 'screen.result.finishButton');
  const lessonLast = draw({ mode: 'quiz', currentQuestionIndex: 3, maxQuestion: 3 });
  assert.equal(footer(lessonLast.r)[0].props.label, 'screen.practice.submitButton', 'the lesson quiz keeps Submit');
});

check('scored at the end: a second tap does not record or move on twice', () => {
  const { r, calls } = draw({ mode: 'quiz', scoreAtEnd: true });
  answerAndSubmit(r);
  const button = footer(r)[0];
  act(() => button.props.onPress());
  act(() => button.props.onPress());
  restore();
  assert.deepEqual(calls.map(c => c[0]), ['submit', 'continue']);
  assert.equal(button.props.disabled, true, 'everything is disabled once it has moved on');
  const body = r.root.findAll(n => typeof n.type !== 'string' && 'marks' in (n.props ?? {}) && 'resultState' in (n.props ?? {}));
  assert.equal(body.length, 1);
  assert.equal(body[0].props.disabled, true, 'and the answer can no longer be changed');
});

check('scored at the end: before the press the answer can still be changed', () => {
  const { r } = draw({ mode: 'quiz', scoreAtEnd: true });
  const body = r.root.findAll(n => typeof n.type !== 'string' && 'marks' in (n.props ?? {}) && 'resultState' in (n.props ?? {}));
  assert.equal(body[0].props.disabled, false);
});

check('practice ignores scoreAtEnd: it still shows its result', () => {
  const { r, calls } = draw({ mode: 'practice', scoreAtEnd: true });
  assert.equal(footer(r)[0].props.label, 'screen.practice.submitButton');
  answerAndSubmit(r);
  restore();
  assert.deepEqual(calls.map(c => c[0]), ['submit']);
  assert.equal(strips(r).length > 0, true);
});

check("the question's scroll content fills the screen, so a carried word is not clipped below it", () => {
  // Android clips a scroll view's children to the content's box.
  for (const mode of ['practice', 'quiz'] as const) {
    const scroll = draw({ mode }).r.root.findAll(n => n.props?.testID === 'question-scroll' && n.props.contentContainerStyle)[0];
    assert.equal(scroll.props.contentContainerStyle.flexGrow, 1, mode);
  }
});

done();
