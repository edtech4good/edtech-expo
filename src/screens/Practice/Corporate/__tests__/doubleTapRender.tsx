/**
 * Double taps on the question shell's footer, rendered in both designs. The
 * footer does not move, so the second tap lands on whatever took the first
 * button's place. After every change of result state (Submit, Try again, Show
 * answer) and every new attempt (Retry) a press inside ARM_MS changes
 * nothing: no call to the screen, the same tries, the same state. A press
 * after it works.
 *
 * Renders the REAL CorporateQuestionShell and McqTextBody over react-native-web
 * (see src/components/ui/__tests__/a11yHarness.ts), with a clock the test
 * sets.
 *
 * Plain script run by `tsx` (package.json `test:shell`). Exits non-zero on
 * the first failure.
 */
import React from 'react';
import { act, assert, check, done, extra, h, render, state, THEME } from '../../../../components/ui/__tests__/a11yHarness';
import { choiceQuestion } from '../../../../transforms/__tests__/contentFixtures';

extra['react-native-safe-area-context'] = { __esModule: true, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
extra['@react-navigation/bottom-tabs'] = { __esModule: true, BottomTabBarHeightContext: React.createContext(undefined) };
extra['@/assets'] = {
  __esModule: true,
  Images: { CorrectExpression: { uri: 'mascot-correct' }, IncorrectExpression: { uri: 'mascot-incorrect' } },
};
(THEME.fontSizes as any).subtitle = 18;

const Shell = require('../CorporateQuestionShell').default;
const Body = require('../McqTextBody').default;

let clock = 1_000_000;
Date.now = () => clock;

type Design = 'corporate' | 'kids';
type Mode = 'practice' | 'quiz';
const DESIGNS: Design[] = ['corporate', 'kids'];
const FOOTER = ['footer-submit', 'footer-retry', 'result-showAnswer', 'result-tryAgain', 'result-next'];

/** A question just shown, and ARM_MS already past. */
function open(design: Design, mode: Mode) {
  state.isCorporate = design === 'corporate';
  const calls: unknown[][] = [];
  const r = render(
    h(Shell, {
      Body,
      question: choiceQuestion(),
      mode,
      hideRetry: mode === 'quiz',
      currentQuestionIndex: 1,
      maxQuestion: 2,
      onSubmit: (...a: unknown[]) => calls.push(['submit', ...a.slice(0, 3)]),
      onContinue: () => calls.push(['continue']),
    }),
  );
  clock += 5000;
  const node = (testID: string) =>
    r.root.findAll((x: any) => x.props?.testID === testID && typeof x.props.onPress === 'function' && x.props.label !== undefined)[0];
  const offered = () => FOOTER.filter(id => node(id) !== undefined);
  const press = (testID: string) => {
    const button = node(testID);
    assert.ok(button, `${testID} is offered (offered: ${offered().join(', ')})`);
    act(() => button.props.onPress());
  };
  const body = () => r.root.findAll((x: any) => x.type === Body)[0].props;
  /** Everything a press could change. */
  const snapshot = () => ({
    calls: calls.map(c => c.join(' ')),
    resultState: body().resultState,
    tries: body().tries,
    resetKey: body().resetKey,
    offered: offered(),
  });
  // '12' is the right answer, wherever the shuffle put it.
  const pick = (label: '12' | '7') => {
    const option = r.root.findAll(
      (x: any) => /^answer-option-\d+$/.test(x.props?.testID ?? '') && x.props.accessibilityLabel === label && typeof x.props.onPress === 'function',
    )[0];
    act(() => option.props.onPress());
  };
  /** How many options are chosen. */
  const chosen = () =>
    r.root.findAll((x: any) => /^answer-option-\d+$/.test(x.props?.testID ?? '') && x.props.state === 'selected').length;
  return { r, calls, press, pick, offered, snapshot, chosen };
}

/**
 * Presses `first`, then presses every footer button there is 120, 250 and
 * 499 ms later: nothing may change. Leaves the clock 500 ms after `first`.
 */
function doubleTap(q: ReturnType<typeof open>, first: string, what: string) {
  q.press(first);
  const at = clock;
  const after = q.snapshot();
  assert.ok(after.offered.length > 0, `${what}: there are buttons to tap`);
  for (const ms of [120, 250, 499]) {
    clock = at + ms;
    for (const id of q.offered()) q.press(id);
    assert.deepEqual(q.snapshot(), after, `${what}: a second tap ${ms} ms later changes nothing`);
  }
  clock = at + 500;
  return after;
}

for (const design of DESIGNS) {
  for (const right of [false, true]) {
    const answer = right ? 'right' : 'wrong';
    check(`${design}: Submit in practice (${answer}), a double tap keeps the result on screen`, () => {
      const q = open(design, 'practice');
      q.pick(right ? '12' : '7');
      const after = doubleTap(q, 'footer-submit', `${design} ${answer}`);
      assert.equal(after.resultState, right ? 'correct' : 'incorrect');
      assert.deepEqual(after.calls, [`submit 1 ${right} false`]);
      if (right) {
        q.press('result-next');
        assert.deepEqual(q.snapshot().calls, [`submit 1 true false`, 'continue']);
      } else {
        q.press('result-tryAgain');
        assert.equal(q.snapshot().resultState, 'answering');
        assert.equal(q.snapshot().tries, 2);
      }
      q.r.unmount();
    });

    check(`${design}: Submit in the lesson quiz (${answer}), a double tap keeps the result on screen`, () => {
      const q = open(design, 'quiz');
      q.pick(right ? '12' : '7');
      const after = doubleTap(q, 'footer-submit', `${design} quiz ${answer}`);
      assert.equal(after.resultState, right ? 'correct' : 'incorrect');
      assert.deepEqual(after.offered, ['result-next']);
      assert.deepEqual(after.calls, [`submit 1 ${right} false`]);
      q.press('result-next');
      assert.deepEqual(q.snapshot().calls, [`submit 1 ${right} false`, 'continue']);
      q.r.unmount();
    });
  }

  check(`${design}: Try again, a double tap costs no try and sends no empty answer`, () => {
    const q = open(design, 'practice');
    q.press('footer-submit');
    clock += 500;
    const after = doubleTap(q, 'result-tryAgain', `${design} try again`);
    assert.equal(after.resultState, 'answering');
    assert.equal(after.tries, 2);
    assert.deepEqual(after.offered, ['footer-submit', 'footer-retry']);
    assert.deepEqual(after.calls, ['submit 1 false false']);
    q.press('footer-submit');
    assert.deepEqual(q.snapshot().calls, ['submit 1 false false', 'submit 2 false false']);
    q.r.unmount();
  });

  check(`${design}: Retry while answering, a double tap counts one try`, () => {
    const q = open(design, 'practice');
    q.pick('7');
    assert.equal(q.chosen(), 1, 'an answer is chosen');
    q.press('footer-retry');
    const at = clock;
    clock = at + 120;
    q.press('footer-retry');
    assert.equal(q.snapshot().tries, 2, 'one try, not two');
    assert.equal(q.chosen(), 0, 'the answer is cleared');
    // Submit is as new as Retry is: it sends no empty answer either.
    clock = at + 250;
    q.press('footer-submit');
    assert.deepEqual(q.snapshot().calls, []);
    clock = at + 500;
    q.press('footer-retry');
    assert.equal(q.snapshot().tries, 3, 'a tap after 500 ms works');
    q.r.unmount();
  });

  check(`${design}: a new question takes no press for its first 500 ms`, () => {
    const q = open(design, 'practice');
    const shownAt = clock - 5000; // open() moved the clock on
    clock = shownAt;
    q.pick('7');
    const before = q.snapshot();
    for (const at of [0, 120, 250, 499]) {
      clock = shownAt + at;
      q.press('footer-submit');
      q.press('footer-retry');
      assert.deepEqual(q.snapshot(), before, `a press at ${at} ms changes nothing`);
    }
    clock = shownAt + 500;
    q.press('footer-submit');
    assert.equal(q.snapshot().resultState, 'incorrect', 'Submit works at 500 ms');
    q.r.unmount();
  });

  check(`${design}: a clock set back an hour leaves the buttons working`, () => {
    const q = open(design, 'practice');
    q.pick('7');
    clock -= 3_600_000;
    q.press('footer-submit');
    assert.equal(q.snapshot().resultState, 'incorrect');
    q.r.unmount();
  });

  check(`${design}: Show answer, a double tap leaves the answer on screen`, () => {
    const q = open(design, 'practice');
    // Kids offers Show answer after the third wrong answer, corporate after the first.
    const wrongs = design === 'kids' ? 3 : 1;
    for (let i = 1; i <= wrongs; i++) {
      q.press('footer-submit');
      clock += 500;
      if (i < wrongs) {
        q.press('result-tryAgain');
        clock += 500;
      }
    }
    const after = doubleTap(q, 'result-showAnswer', `${design} show answer`);
    assert.equal(after.resultState, 'revealed');
    assert.deepEqual(after.offered, ['result-next']);
    assert.equal(after.calls.length, wrongs);
    q.press('result-next');
    assert.deepEqual(q.snapshot().calls.slice(wrongs), [`submit ${wrongs} false true`]);
    q.r.unmount();
  });
}

done();
