/**
 * The quiz screen taking a module (level) quiz, rendered end to end, beside
 * the lesson quiz it shares the screen with.
 *
 * Renders the REAL QuizScreen, PracticeContent, CorporateQuestionShell and
 * McqTextBody over react-native-web (see
 * src/components/ui/__tests__/a11yHarness.ts), with only the data hooks, the
 * router, the store and the form library stood in for. Taps go to the
 * components' own onPress handlers.
 *
 * Proves, through the screen: the module quiz's questions come from the level
 * route's id (not the stale selected lesson quiz), nothing says right or wrong
 * between questions, the saved payload has the level result shape under the
 * 'level' kind, the local status is written under the levelid with the score,
 * and the result screen is opened for a level. The lesson quiz is the control:
 * it shows its result, saves under its own id, and goes to the plain result.
 *
 * Plain script run by `tsx` (package.json `test:modulequiz`). Exits non-zero
 * on the first failure.
 */
import React from 'react';
import {
  act,
  assert,
  extra,
  h,
  real,
  render,
  services,
  state,
} from '../../../components/ui/__tests__/a11yHarness';
import type { ReactTestRenderer } from '../../../components/ui/__tests__/a11yHarness';
import { choiceQuestion, OPT_A, OPT_B } from '../../../transforms/__tests__/contentFixtures';
import kidsTokens from '../../../themes/tokens/kids';

// ---- what the stand-ins read and record -----------------------------------

const world: {
  language: string;
  params: Record<string, string>;
  dispatched: any[];
  saved: Array<{ id: string; kind: string; payload: any }>;
  useQuizCalls: Array<[string, string | undefined]>;
  calculated: any[][];
  replaced: unknown[];
  back: number;
  canGoBack: boolean;
  navOptions: any;
  prompts: string[];
  confirm: (() => void) | null;
  popupVisible: boolean[];
  queued: boolean;
  notified: number;
  /** The selected lesson quiz's name. */
  quizName: string;
  /** What the quiz hook reports when it has no questions to give: null = the normal rows. */
  noQuestions: null | 'loading' | 'needsConnection' | 'unavailable';
} = {
  language: 'en',
  params: {},
  dispatched: [],
  saved: [],
  useQuizCalls: [],
  calculated: [],
  replaced: [],
  back: 0,
  canGoBack: true,
  navOptions: null,
  prompts: [],
  confirm: null,
  popupVisible: [],
  queued: false,
  notified: 0,
  quizName: 'Old lesson quiz',
  noQuestions: null,
};

const levelRow = (n: number) => ({
  levelid: 'L1',
  levelquizquestionid: `lqq${n}`,
  levelquizquestionorder: n,
  levelquizquestionstatus: true,
  questionid: `q${n}`,
  question: choiceQuestion(),
});
const lessonRow = (n: number) => ({
  lessonquizid: 'lq-old',
  lessonquizquestionid: `lessonqq${n}`,
  lessonquizquestionorder: n,
  lessonquizquestionstatus: true,
  questionid: `q${n}`,
  question: choiceQuestion(),
});

const NO_ROWS: any[] = [];
const LEVEL_ROWS = [levelRow(1), levelRow(2)];
const LESSON_ROWS = [lessonRow(1), lessonRow(2)];

// react-hook-form: a plain value store with the calls QuizScreen makes.
const fakeForm = (defaults: Record<string, unknown>) => {
  const values: Record<string, unknown> = { ...defaults };
  return {
    getValues: (name?: string) => (name ? values[name] : values),
    setValue: (name: string, v: unknown) => {
      values[name] = v;
    },
    handleSubmit: () => () => undefined,
    watch: () => ({ unsubscribe: () => undefined }),
  };
};

const Pass = (p: any) => h(require('react-native-web').View, null, p.children);
const base = extra['expo-router'] as any;
extra['expo-router'] = {
  ...base,
  router: {
    navigate: () => undefined,
    back: () => {
      world.back += 1;
    },
    replace: (to: unknown) => world.replaced.push(to),
  },
  useLocalSearchParams: () => world.params,
  useNavigation: () => ({
    setOptions: (o: unknown) => {
      world.navOptions = o;
    },
    canGoBack: () => world.canGoBack,
    addListener: () => () => undefined,
  }),
};
extra['react-hook-form'] = {
  __esModule: true,
  // One store per mounted screen, as the real library keeps.
  useForm: (o: any) => {
    const ref = React.useRef<ReturnType<typeof fakeForm>>();
    if (!ref.current) ref.current = fakeForm(o?.defaultValues ?? {});
    return ref.current;
  },
};
extra['@/redux'] = {
  __esModule: true,
  useAppSelector: (select: (s: unknown) => unknown) => select({}),
  useAppDispatch: () => (a: unknown) => world.dispatched.push(a),
};
extra['@/redux/slices'] = {
  __esModule: true,
  ActivityProgressActions: require('../../../redux/slices/ActivityProgressSlice').ActivityProgressActions,
  getProfile: () => ({ schooluserid: 'u1' }),
  getLearnerId: () => 'u1',
  getSelectedLanguage: () => world.language,
  // A stale selection from an earlier lesson quiz: the module quiz must not use it.
  getSelectedLesson: () => ({ lessonid: 'old-lesson' }),
  getSelectedModule: () => ({ lessonquizid: 'lq-old', lessonquizname: world.quizName }),
  getSelectedUnit: () => ({ levelid: 'L-selected' }),
};
extra['@/utils'] = { ...(extra['@/utils'] as object), createTimeStamp: () => 1700000000000 };
extra['@/components/ui/NavRail'] = { __esModule: true, NAV_RAIL_WIDTH: 72, default: Pass };
extra['@/components/ui/NavSidebar'] = { __esModule: true, NAV_SIDEBAR_WIDTH: 240, default: Pass };
extra['../Practice/Components/ResultPopUpModal'] = {
  __esModule: true,
  default: (p: any) => {
    world.popupVisible.push(!!p.isVisible);
    return null;
  },
};
const baseUi = extra['@/components/ui'] as any;
extra['@/components/ui'] = {
  ...baseUi,
  AppButton: (p: any) =>
    h(require('react-native-web').View, { testID: p.testID, onPress: p.onPress, accessibilityLabel: p.label }),
};
extra['react-native-safe-area-context'] = {
  __esModule: true,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
};
extra['@react-navigation/bottom-tabs'] = { __esModule: true, BottomTabBarHeightContext: React.createContext(undefined) };
// Every question is a text choice, drawn by the real corporate shell.
// One component for the whole run (the real registry returns a stable one per template).
const McqShell = React.forwardRef((p: any, ref) =>
  h(require('../../Practice/Corporate/CorporateQuestionShell').default, {
    ...p,
    ref,
    Body: require('../../Practice/Corporate/McqTextBody').default,
  }),
);
// A renderer that is not the corporate shell (it shows its own result, or waits for the popup's
// button): the test reads the props the screen gave it and calls them as such a renderer would.
const legacy: { on: boolean; props: any } = { on: false, props: null };
const LegacyRenderer = React.forwardRef((p: any) => {
  legacy.props = p;
  return null;
});
extra['@/screens/Practice/Corporate/registry'] = {
  __esModule: true,
  resolveQuestionModule: () => (legacy.on ? LegacyRenderer : McqShell),
};
const baseComponents = extra['@/components'] as any;
// One component for the whole run: a new function per property read would remount the question on every render.
const RealPracticeContent = real('../../practices/PracticeContent');
// The exit prompt: records what it is asked to show and keeps the handler of its Confirm.
const PromptModal = React.forwardRef((p: any, ref: any) => {
  React.useImperativeHandle(ref, () => ({
    show: (message: string) => {
      world.prompts.push(message);
    },
    hide: () => undefined,
  }));
  world.confirm = p.onConfirm;
  return null;
});
const BackStub = (p: any) => h(require('react-native-web').View, { testID: 'back', onPress: p.onPress });
extra['@/components'] = new Proxy(baseComponents, {
  get: (target, name: string) =>
    name === 'PracticeContent'
      ? RealPracticeContent
      : name === 'GenericModal'
      ? PromptModal
      : name === 'BackButton'
      ? BackStub
      : target[name],
});

services.useNavShell = () => ({ isRail: false, isSidebar: false });
services.useResult = () => ({
  calculateResult: async (a: unknown[]) => {
    world.calculated.push(a);
  },
});
services.notifyResultQueued = () => {
  world.notified += 1;
};
services.useQuiz = (id: string, kind?: string) => {
  world.useQuizCalls.push([id, kind]);
  return {
    fetch: async () => undefined,
    isFetching: false,
    // Stable rows, as the real hook's memo gives (a new array each render would reset the question).
    questions: world.noQuestions ? NO_ROWS : kind === 'level' ? LEVEL_ROWS : LESSON_ROWS,
    status: world.noQuestions ?? 'ready',
    saveResult: async (payload: unknown) => {
      world.saved.push({ id, kind: kind ?? 'lesson', payload });
      return { synced: !world.queued };
    },
  };
};

// ---- driving it --------------------------------------------------------------

const realNow = Date.now;
let offset = 0;
// The shell ignores taps for 500 ms after a question shows and after each result
// change; each tap moves the clock on.
const tick = () => {
  offset += 5000;
  Date.now = () => realNow() + offset;
};

// The kids type scale's tablet eyebrow, so a counter that reads that role shows it.
const EYEBROW = kidsTokens.typeScale.km.tablet.eyebrow;
services.useTypeRole = (role: string) => ({
  fontFamily: 'NotoSansKhmer',
  ...(role === 'eyebrow' ? EYEBROW : { fontSize: 20, lineHeight: 26 }),
});
/** The size, line height, right margin and letter spacing the header's counter is drawn with. */
function counterStyle() {
  const r = render(world.navOptions.headerRight());
  const node = r.root.findAll((n: any) => n.type === require('react-native-web').Text)[0];
  const style = require('react-native-web').StyleSheet.flatten(node.props.style);
  r.unmount();
  return [style.fontSize, style.lineHeight, style.marginRight, Math.round(style.letterSpacing * 10) / 10];
}
const reset = (params: Record<string, string>) => {
  world.params = params;
  world.dispatched = [];
  world.saved = [];
  world.useQuizCalls = [];
  world.calculated = [];
  world.replaced = [];
  world.back = 0;
  world.canGoBack = true;
  world.navOptions = null;
  world.prompts = [];
  world.confirm = null;
  world.popupVisible = [];
  world.queued = false;
  world.notified = 0;
  world.quizName = 'Old lesson quiz';
  world.noQuestions = null;
};
const textOf = (n: any): string =>
  n.children.map((c: any) => (typeof c === 'string' ? c : textOf(c))).join('');
const strips = (r: ReactTestRenderer) => r.root.findAll(n => n.props?.testID === 'result-strip');
const optionLabelled = (r: ReactTestRenderer, label: string) =>
  r.root.findAll(
    n => typeof n.props?.testID === 'string' && /^answer-option-\d+$/.test(n.props.testID) && typeof n.props.onPress === 'function' && n.props.accessibilityLabel === label,
    { deep: false },
  )[0];
const footer = (r: ReactTestRenderer) =>
  r.root.findAll(n => typeof n.type !== 'string' && /^(footer-submit|result-next)$/.test(n.props?.testID ?? '') && n.props.label !== undefined)[0];

async function answer(r: ReactTestRenderer, label: string) {
  tick();
  act(() => optionLabelled(r, label).props.onPress());
  tick();
  await act(async () => {
    footer(r).props.onPress();
  });
}

const Screen = () => h(require('../QuizScreen').default);

async function main() {
  await check2('module quiz: asks for the level\'s questions, not the stale selected lesson quiz', async () => {
    reset({ kind: 'level', levelid: 'L1' });
    const r = render(h(Screen));
    assert.deepEqual(world.useQuizCalls[0], ['L1', 'level']);
    r.unmount();
  });

  await check2('module quiz: no right or wrong between questions, then saves, scores and opens the result', async () => {
    reset({ kind: 'level', levelid: 'L1' });
    const r = render(h(Screen));
    // Q1 right ('12' is correct), Q2 wrong ('7').
    await answer(r, '12');
    assert.equal(strips(r).length, 0, 'no result strip after question 1');
    assert.equal(world.saved.length, 0, 'not saved until the last question');
    assert.deepEqual(world.replaced, []);
    await answer(r, '7');
    assert.equal(strips(r).length, 0, 'no result strip after the last question');
    assert.ok(world.popupVisible.every(v => v === false), 'the result popup never opens');

    // Saved under the level quiz, with the level result shape.
    assert.equal(world.saved.length, 1);
    assert.deepEqual([world.saved[0].id, world.saved[0].kind], ['L1', 'level']);
    const payload = world.saved[0].payload;
    assert.equal(payload.starttime, 1700000000000);
    assert.equal(payload.result.length, 2);
    assert.deepEqual(payload.result.map((x: any) => x.iscorrect), [true, false]);
    assert.deepEqual(
      payload.result.map((x: any) => [x.levelid, x.levelquizquestionid, x.questionid]),
      [['L1', 'lqq1', 'q1'], ['L1', 'lqq2', 'q2']],
    );
    assert.ok(payload.result.every((x: any) => !('lessonquizid' in x) && x.answer?.v === 1), 'no lesson fields; the answer rides along');
    assert.deepEqual(payload.result[0].answer.selected, [OPT_B]);
    assert.deepEqual(payload.result[1].answer.selected, [OPT_A]);

    // Local status under the levelid, with the score (1 of 2 = 50%, not passed).
    const local = world.dispatched.filter(a => a?.type?.endsWith('markLocal'));
    assert.equal(local.length, 1);
    assert.deepEqual(local[0].payload, { userId: 'u1', activityId: 'L1', status: 'inProgress', bestPercentage: 50 });
    assert.equal(world.calculated.length, 1);
    assert.equal(world.calculated[0].length, 2);
    assert.deepEqual(world.replaced, [{ pathname: '/home/result', params: { kind: 'level', levelid: 'L1' } }]);
    assert.equal(world.notified, 0, 'synced: no "saved on this device" notice');
    r.unmount();
  });

  await check2('module quiz: all right is done on the device with 100%', async () => {
    reset({ kind: 'level', levelid: 'L1' });
    const r = render(h(Screen));
    await answer(r, '12');
    await answer(r, '12');
    const local = world.dispatched.filter(a => a?.type?.endsWith('markLocal'));
    assert.deepEqual(local[0].payload, { userId: 'u1', activityId: 'L1', status: 'done', bestPercentage: 100 });
    r.unmount();
  });

  await check2('module quiz: not synced (offline) tells the learner it is saved on the device', async () => {
    reset({ kind: 'level', levelid: 'L1' });
    world.queued = true;
    const r = render(h(Screen));
    await answer(r, '12');
    await answer(r, '12');
    assert.equal(world.notified, 1);
    r.unmount();
  });

  await check2('module quiz: the levelid falls back to the selected unit when the route has none', async () => {
    reset({ kind: 'level' });
    const r = render(h(Screen));
    assert.deepEqual(world.useQuizCalls[0], ['L-selected', 'level']);
    r.unmount();
  });

  await check2('lesson quiz (the control): shows its result, saves under its own id, opens the plain result', async () => {
    reset({});
    const r = render(h(Screen));
    assert.deepEqual(world.useQuizCalls[0], ['lq-old', 'lesson']);
    tick();
    act(() => optionLabelled(r, '12').props.onPress());
    tick();
    await act(async () => {
      footer(r).props.onPress();
    });
    assert.ok(strips(r).length > 0, 'the lesson quiz shows right or wrong after each question');
    assert.equal(world.saved.length, 0);
    // Next, then the second question and the end.
    tick();
    await act(async () => {
      footer(r).props.onPress();
    });
    await answer(r, '12');
    tick();
    await act(async () => {
      footer(r).props.onPress();
    });
    assert.equal(world.saved.length, 1);
    assert.deepEqual([world.saved[0].id, world.saved[0].kind], ['lq-old', 'lesson']);
    assert.deepEqual(
      world.saved[0].payload.result.map((x: any) => x.lessonquizquestionid),
      ['lessonqq1', 'lessonqq2'],
    );
    const local = world.dispatched.filter(a => a?.type?.endsWith('markLocal'));
    assert.deepEqual(local[0].payload, { userId: 'u1', activityId: 'lq-old', status: 'done' });
    assert.deepEqual(world.replaced, ['/home/result']);
    r.unmount();
  });

  await check2('module quiz, a renderer that is not the shell: no popup, it moves on by itself', async () => {
    reset({ kind: 'level', levelid: 'L1' });
    legacy.on = true;
    const r = render(h(Screen));
    assert.equal(legacy.props.currentQuestionIndex, 1);
    await act(async () => {
      await legacy.props.onSubmit(1, true, false, null);
    });
    assert.equal(legacy.props.currentQuestionIndex, 2, 'on to question 2 without a button press');
    assert.ok(world.popupVisible.every(v => v === false), 'the result popup never opens');
    await act(async () => {
      await legacy.props.onSubmit(1, false, false, null);
    });
    assert.equal(world.saved.length, 1);
    assert.deepEqual(world.saved[0].payload.result.map((x: any) => x.iscorrect), [true, false]);
    assert.ok(world.popupVisible.every(v => v === false));
    legacy.on = false;
    r.unmount();
  });

  await check2('lesson quiz, the same renderer: the popup opens and waits for its button (the control)', async () => {
    reset({});
    legacy.on = true;
    const r = render(h(Screen));
    await act(async () => {
      await legacy.props.onSubmit(1, true, false, null);
    });
    assert.equal(world.popupVisible[world.popupVisible.length - 1], true, 'the popup is open');
    assert.equal(legacy.props.currentQuestionIndex, 1, 'still on question 1');
    legacy.on = false;
    r.unmount();
  });

  await check2('exit prompt: backing out asks first, then leaves (back when it can; to the level, or the lesson, when it cannot)', async () => {
    for (const [params, expected] of [
      [{ kind: 'level', levelid: 'L1' }, { pathname: '/home/levels', params: { levelid: 'L1' } }],
      [{}, { pathname: '/home/lessons', params: { lessonid: 'old-lesson' } }],
    ] as const) {
      reset(params as Record<string, string>);
      const r = render(h(Screen));
      act(() => world.navOptions.headerLeft().props.onPress());
      assert.deepEqual(world.prompts, ['screen.practice.exitQuizMessage'], 'asks before leaving');
      assert.equal(world.back + world.replaced.length, 0, 'nothing has happened yet');
      act(() => world.confirm!());
      assert.equal(world.back, 1, 'confirmed: back');
      world.canGoBack = false;
      act(() => world.confirm!());
      assert.deepEqual(world.replaced, [expected], 'nothing to go back to: the level / lesson screen');
      r.unmount();
    }
  });

  for (const status of ['loading', 'needsConnection', 'unavailable'] as const) {
    await check2(`no questions to ask (${status}): the header back leaves at once, with no exit prompt, for a lesson and a module quiz`, async () => {
      for (const [params, expected] of [
        [{ kind: 'level', levelid: 'L1' }, { pathname: '/home/levels', params: { levelid: 'L1' } }],
        [{}, { pathname: '/home/lessons', params: { lessonid: 'old-lesson' } }],
      ] as const) {
        reset(params as Record<string, string>);
        world.noQuestions = status;
        const r = render(h(Screen));
        act(() => world.navOptions.headerLeft().props.onPress());
        assert.equal(world.back, 1, 'one tap goes back');
        assert.deepEqual(world.prompts, [], 'no exit prompt (it has nothing to lose, and is not mounted)');
        world.canGoBack = false;
        act(() => world.navOptions.headerLeft().props.onPress());
        assert.deepEqual(world.replaced, [expected], 'nothing to go back to: the level / lesson screen');
        r.unmount();
      }
    });
  }

  await check2('offline with nothing kept: a message that the quiz needs a connection, and a back button that works', async () => {
    for (const [kind, corporate] of [
      [{ kind: 'level', levelid: 'L1' }, true],
      [{}, true],
      [{}, false], // the kids theme shares the screen and shows the same state
    ] as Array<[Record<string, string>, boolean]>) {
      reset(kind);
      state.isCorporate = corporate;
      world.noQuestions = 'needsConnection';
      const r = render(h(Screen));
      const box = r.root.findAll(n => n.props?.testID === 'quiz-unavailable');
      assert.ok(box.length > 0, 'the state is drawn, not an empty quiz');
      const msg = r.root.findAll(n => n.props?.testID === 'quiz-unavailable-message')[0];
      assert.equal(textOf(msg), 'screen.quiz.needsConnection');
      assert.equal(msg.props.accessibilityLiveRegion, 'polite', 'announced on Android');
      assert.equal(msg.props.accessibilityRole, 'alert');
      assert.equal(r.root.findAll(n => n.props?.testID === 'practice-progress-track').length, 0, 'no quiz chrome');
      assert.equal(world.navOptions.headerRight?.() ?? null, null, 'no "1 OF 0" in the header');
      const back = r.root.findAll(n => n.props?.testID === 'quiz-unavailable-back' && typeof n.props.onPress === 'function')[0];
      assert.equal(back.props.label, 'button.back');
      act(() => back.props.onPress());
      assert.equal(world.back, 1, 'the body button goes back');
      assert.equal(r.root.findAll(n => n.props?.testID === 'quiz-unavailable-retry').length, 0, 'the quiz has no retry button');
      r.unmount();
    }
    state.isCorporate = true;
  });

  await check2('the server has no questions for it: its own message, and the way back', async () => {
    reset({});
    world.noQuestions = 'unavailable';
    const r = render(h(Screen));
    const msg = r.root.findAll(n => n.props?.testID === 'quiz-unavailable-message')[0];
    assert.equal(textOf(msg), 'screen.quiz.unavailable');
    assert.equal(world.navOptions.headerRight?.() ?? null, null, 'no "1 OF 0" in the header');
    r.unmount();
  });

  await check2('still loading: no message yet (the spinner), and a quiz with questions shows none', async () => {
    reset({});
    world.noQuestions = 'loading';
    const r = render(h(Screen));
    assert.equal(r.root.findAll(n => n.props?.testID === 'quiz-unavailable').length, 0);
    assert.equal(world.navOptions.headerRight?.() ?? null, null, 'no "1 OF 0" while loading');
    r.unmount();
    reset({});
    const r2 = render(h(Screen));
    assert.equal(r2.root.findAll(n => n.props?.testID === 'quiz-unavailable').length, 0);
    assert.equal(world.navOptions.headerRight().props.testID, 'practice-progress-label', 'with questions the counter shows');
    assert.deepEqual(world.navOptions.headerRight().props.children, 'screen.practice.progressLabel{"i":1,"n":2}');
    r2.unmount();
  });

  await check2('module quiz title is "Module quiz", not the stale lesson quiz\'s name', async () => {
    reset({ kind: 'level', levelid: 'L1' });
    const r = render(h(Screen));
    assert.equal(world.navOptions.title, 'screen.level.moduleQuiz.chip');
    assert.ok(JSON.stringify(world.navOptions.headerTitle()).includes('screen.level.moduleQuiz.chip'));
    assert.ok(!JSON.stringify(world.navOptions.headerTitle()).includes('Old lesson quiz'));
    r.unmount();
    reset({});
    const r2 = render(h(Screen));
    assert.equal(world.navOptions.title, 'Old lesson quiz');
    r2.unmount();
  });

  await check2('kids: the counter, the progress bar and the quiz\'s own Khmer name as a wrapped title', async () => {
    reset({});
    state.isCorporate = false;
    world.quizName = 'សំណួរអំពីការរាប់លេខពីមួយដល់ម្ភៃ';
    const r = render(h(Screen));
    assert.equal(world.navOptions.title, world.quizName);
    assert.ok(JSON.stringify(world.navOptions.headerTitle()).includes(world.quizName), 'the wrapped title');
    assert.equal(world.navOptions.headerRight().props.testID, 'practice-progress-label');
    assert.equal(world.navOptions.headerRight().props.children, 'screen.practice.progressLabel{"i":1,"n":2}');
    assert.ok(r.root.findAll(n => n.props?.testID === 'practice-progress-track').length > 0, 'the progress bar');
    r.unmount();
    state.isCorporate = true;
  });

  await check2('the counter: kids take the eyebrow role\'s size, corporate keeps its own', async () => {
    // [size, line height, margin, spacing]; Latin spacing follows the size.
    for (const [language, corporate, kidsSpacing] of [['en', [12, undefined, 20, 1.2], 1.4], ['km', [13, 20, 20, 0], 0]] as const) {
      reset({});
      world.language = language;
      const r = render(h(Screen));
      assert.deepEqual(counterStyle(), [...corporate], `corporate ${language}`);
      r.unmount();
      reset({});
      world.language = language;
      state.isCorporate = false;
      const kids = render(h(Screen));
      assert.deepEqual(counterStyle(), [14, 24, 20, kidsSpacing], `kids ${language}`);
      kids.unmount();
      state.isCorporate = true;
    }
    world.language = 'en';
  });

  await check2('kids module quiz: no right or wrong along the way', async () => {
    reset({ kind: 'level', levelid: 'L1' });
    state.isCorporate = false;
    const r = render(h(Screen));
    await answer(r, '12');
    assert.equal(strips(r).length, 0, 'no result strip after question 1');
    await answer(r, '7');
    assert.equal(strips(r).length, 0, 'no result strip after the last question');
    assert.ok(world.popupVisible.every(v => v === false), 'the result popup never opens');
    assert.equal(world.saved.length, 1);
    assert.deepEqual(world.replaced, [{ pathname: '/home/result', params: { kind: 'level', levelid: 'L1' } }]);
    r.unmount();
    state.isCorporate = true;
  });

  Date.now = realNow;
  console.log = out;
  out(`\n${okCount} checks passed`);
  process.exit(0);
}

// The screen logs every question and result; only this test's own lines are kept.
const out = console.log;
console.log = () => undefined;
let okCount = 0;
async function check2(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    okCount += 1;
    out(`ok  ${name}`);
  } catch (e) {
    console.error(`FAIL ${name}`);
    throw e;
  }
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
