/**
 * The learner's pages as a teacher opens them: where they go (and that a
 * learner's addresses are unchanged), a quiz opened at one question, leaving,
 * what is left chosen, and the strip over them.
 *
 * Plain script run by `tsx`. Exits non-zero on the first failure.
 */
import {
  act,
  answer,
  around,
  assert,
  begin,
  check,
  done,
  h,
  main,
  nav,
  ok,
  open,
  serve,
  settle,
  slices,
  state,
  store,
  LESSON,
} from './support/previewWorld';
import React from 'react';

const RN = require('react-native-web');
const { LearnerRoutesContext, LEARNER_ROUTES, withParams } = require('../../learnerRoutes');
const { previewRoutes, lessonPreview, moduleQuizPreview, questionPreview } = require('../preview/addresses');
const LessonSelectionScreen = require('../../LessonSelection/LessonSelectionScreen').default;
const PracticeScreen = require('../../Practice/PracticeScreen').default;
const QuizScreen = require('../../Quiz/QuizScreen').default;
const ResultScreen = require('../../Result/ResultScreen').default;
const PreviewStack = require('../preview/PreviewStack').default;
const PreviewLayout = require('../../../../app/(app)/teacher/preview/_layout').default;
const PreviewStrip = require('../preview/PreviewStrip').default;
const { PreviewQuiz, PreviewPractice, PreviewVideo } = require('../preview/PreviewPages');
const OfflineBannerFrame = require('../../../components/ui/OfflineBannerFrame').default;
const { OfflineBannerHeightContext } = require('../../../services/offlineBannerHeight');
const { isNavItemCurrent, activeNavRouteName } = require('../../../constants/NavItems');

const left: string[] = [];
const PREVIEW = () => previewRoutes('ls1', () => left.push('left'));
const inPreview = (screen: any, routes = PREVIEW()) => () =>
  h(LearnerRoutesContext.Provider, { value: routes }, h(screen));
const select = (module: object) => store.dispatch(slices.SelectionActions.selectModule(module));
const serveSaves = () => {
  serve('result/lesson/practice/p1', ok({}));
  serve('result/lesson/quiz/z1', ok({}));
  serve('result/level/quiz/L1', ok({}));
  serve('student/awards/overview', ok({ levels: [] }));
};
const byTestId = (page: any, id: string) =>
  page.r.root.findAll((n: any) => n.props.testID === id && typeof n.props.onPress === 'function', { deep: false })[0];
const quiz = () => select({ lessonquizid: 'z1', lessonquizname: 'Check' });
/** The id of the question on the page. */
const shown = (page: any): string =>
  page.r.root.findAll((n: any) => n.props.question?.questionid !== undefined)[0].props.question.questionid;

main(async () => {
  await check('a learner\'s addresses are the ones these screens always had', () => {
    assert.deepEqual(LEARNER_ROUTES, {
      home: '/home/subjects',
      lessons: '/home/lessons',
      levels: '/home/levels',
      result: '/home/result',
      lessonResult: '/home/result',
      learning: 'home/lessons/1',
      practice: 'home/practices/1',
      quiz: 'home/quizzes/1',
      opensAtQuestion: false,
    });
    assert.deepEqual(withParams('/home/lessons', { lessonid: 'a' }), { pathname: '/home/lessons', params: { lessonid: 'a' } });
    assert.deepEqual(withParams('/home/lessons'), { pathname: '/home/lessons', params: undefined });
  });

  await check('the preview\'s addresses all stay under /teacher/preview and say their lesson', () => {
    const at = (name: string) => ({ pathname: `/teacher/preview${name}`, params: { lessonid: 'ls1' } });
    const { leave, ...routes } = PREVIEW();
    assert.equal(typeof leave, 'function');
    assert.deepEqual(routes, {
      lessons: at(''),
      levels: '/teacher/scores',
      result: '/teacher/preview/result',
      lessonResult: at('/result'),
      learning: at('/learning'),
      practice: at('/practice'),
      quiz: at('/quiz'),
      opensAtQuestion: true,
    });
    assert.deepEqual(previewRoutes(undefined, leave).quiz, { pathname: '/teacher/preview/quiz', params: {} });
    assert.deepEqual(lessonPreview('ls1'), at(''));
    assert.deepEqual(moduleQuizPreview('L1'), { pathname: '/teacher/preview/quiz', params: { kind: 'level', levelid: 'L1' } });
    assert.deepEqual(moduleQuizPreview('L1', 'q2').params, { kind: 'level', levelid: 'L1', start: 'q2' });
    assert.deepEqual(questionPreview({ lessonid: 'ls1', lessonquizid: 'z1', name: 'Check', start: 'q2' }), {
      pathname: '/teacher/preview/quiz',
      params: { lessonid: 'ls1', lessonquizid: 'z1', name: 'Check', start: 'q2' },
    });
  });

  for (const [who, expected] of [
    ['learner', ['home/lessons/1', 'home/practices/1', 'home/quizzes/1']],
    ['teacher', [PREVIEW().learning, PREVIEW().practice, PREVIEW().quiz]],
  ] as const) {
    await check(`the lesson's list, ${who}: each row opens its own page`, async () => {
      begin(who);
      nav.params = { lessonid: LESSON.lessonid };
      const page = await open(who === 'learner' ? () => h(LessonSelectionScreen) : inPreview(LessonSelectionScreen));
      for (const id of ['learning-v1', 'practice-p1', 'quiz-z1']) {
        const found = page.r.root.findAll((n: any) => String(n.props.testID ?? '').includes(id.split('-')[1]) && typeof n.props.onPress === 'function', { deep: false });
        assert.ok(found.length, id);
        await act(async () => found[0].props.onPress());
        await settle();
      }
      assert.deepEqual(nav.went, expected.map(to => ['navigate', to]));
    });
  }

  await check('a finished quiz opens the preview\'s result, and a learner\'s theirs', async () => {
    for (const [who, to] of [['teacher', PREVIEW().lessonResult], ['learner', '/home/result']] as const) {
      begin(who);
      serveSaves();
      quiz();
      const page = await open(who === 'teacher' ? inPreview(QuizScreen) : () => h(QuizScreen));
      await answer(page);
      await answer(page);
      await answer(page);
      assert.deepEqual(nav.went, [['replace', to]], who);
    }
  });

  await check('a finished module quiz names its module to the preview\'s result', async () => {
    begin('teacher');
    nav.params = { kind: 'level', levelid: 'L1' };
    const page = await open(inPreview(QuizScreen, previewRoutes(undefined, () => undefined)));
    await answer(page);
    await answer(page);
    assert.deepEqual(nav.went, [['replace', { pathname: '/teacher/preview/result', params: { kind: 'level', levelid: 'L1' } }]]);
  });

  for (const [at, start, first] of [
    ['a question in the middle', 'q2', 'q2'],
    ['the last question', 'q3', 'q3'],
    ['a question the quiz does not have', 'gone', 'q1'],
  ]) {
    await check(`opened at ${at}: that one is shown, and no result follows`, async () => {
      begin('teacher');
      quiz();
      nav.params = { start };
      nav.canGoBack = true;
      const page = await open(inPreview(QuizScreen));
      assert.equal(shown(page), first);
      for (let n = Number(first.slice(1)); n <= 3; n++) await answer(page);
      assert.deepEqual(nav.went, [['back']]);
      assert.ok(!store.getState().result.maxScore);
    });
  }

  await check('a learner\'s quiz starts at its first question whatever the address says', async () => {
    begin('learner');
    serveSaves();
    quiz();
    nav.params = { start: 'q3' };
    const page = await open(() => h(QuizScreen));
    assert.equal(shown(page), 'q1');
  });

  await check('without history: a finished practice and a left quiz go to the preview\'s lesson; a module quiz leaves', async () => {
    begin('teacher');
    nav.canGoBack = false;
    select({ lessonpracticeid: 'p1', lessonpracticename: 'Practise' });
    let page = await open(inPreview(PracticeScreen));
    await answer(page);
    await answer(page);
    assert.deepEqual(nav.went, [['replace', PREVIEW().lessons]]);

    begin('teacher');
    nav.canGoBack = false;
    quiz();
    nav.params = { start: 'q3' };
    page = await open(inPreview(QuizScreen));
    await answer(page);
    assert.deepEqual(nav.went, [['replace', PREVIEW().lessons]]);

    begin('teacher');
    nav.canGoBack = false;
    left.length = 0;
    nav.params = { kind: 'level', levelid: 'L1', start: 'q2' };
    page = await open(inPreview(QuizScreen));
    await answer(page);
    assert.deepEqual([nav.went, left], [[], ['left']]);
  });

  await check('the result\'s button goes back to the preview\'s lesson when there is no history', async () => {
    begin('teacher');
    nav.canGoBack = false;
    store.dispatch(slices.SelectionActions.selectLesson(LESSON));
    const page = await open(inPreview(ResultScreen));
    const press = page.r.root.findAll((n: any) => typeof n.props.onFinish === 'function')[0].props.onFinish;
    act(() => press());
    assert.deepEqual(nav.went, [['replace', PREVIEW().lessons]]);
  });

  await check('a quiz named in the address is chosen, then shown', async () => {
    begin('teacher');
    nav.params = { lessonid: 'ls1', lessonquizid: 'z1', name: 'Check', start: 'q2' };
    const page = await open(inPreview(PreviewQuiz));
    assert.deepEqual(store.getState().selection.moduleResource ?? (slices.getSelectedModule(store.getState())), { lessonquizid: 'z1', lessonquizname: 'Check' });
    assert.equal(shown(page), 'q2');
  });

  await check('a page with nothing chosen goes to the lesson', async () => {
    for (const screen of [PreviewQuiz, PreviewPractice, PreviewVideo]) {
      begin('teacher');
      const page = await open(inPreview(screen));
      assert.deepEqual(page.r.root.findByType('redirect' as any).props.href, PREVIEW().lessons);
    }
  });

  const stack = async (params: Record<string, string>) => {
    nav.params = params;
    const page = await open(() => h(PreviewStack));
    // The lesson page's arrow leaves, as Close does.
    const first = page.r.root.findAll((n: any) => n.type === 'stack-screen' && n.props.name === 'index')[0];
    return { page, leave: first.props.options.headerLeft().props.onPress as () => void };
  };

  await check('Close goes back where there is history, and else puts the parent page in its place', async () => {
    for (const [params, parent] of [
      [{ lessonid: 'ls1' }, { name: 'scores/[lessonid]', params: { lessonid: 'ls1' } }],
      [{ kind: 'level', levelid: 'L1' }, { name: 'scores/module/[levelid]', params: { levelid: 'L1' } }],
      [{}, { name: 'scores/index' }],
    ] as const) {
      begin('teacher');
      around.history = 2;
      let { leave } = await stack(params);
      leave();
      assert.deepEqual(around.did, ['goBack']);
      begin('teacher');
      around.history = 1;
      ({ leave } = await stack(params));
      leave();
      assert.deepEqual(around.did, [['reset', { index: 0, routes: [parent] }]]);
    }
  });

  await check('Android\'s Back leaves only where there is nothing to go back to', async () => {
    const handlers: Array<() => boolean> = [];
    const real = RN.BackHandler.addEventListener;
    RN.BackHandler.addEventListener = (_: string, handler: () => boolean) => {
      handlers.push(handler);
      return { remove: () => undefined };
    };
    for (const [history, stacked, taken] of [[1, 0, true], [2, 0, false], [1, 1, false]] as const) {
      begin('teacher');
      handlers.length = 0;
      Object.assign(around, { history, stacked });
      await stack({ lessonid: 'ls1' });
      assert.equal(handlers.at(-1)!(), taken, `${history}/${stacked}`);
      assert.equal(around.did.length, taken ? 1 : 0);
    }
    RN.BackHandler.addEventListener = real;
  });

  await check('leaving the preview leaves no lesson, quiz or result chosen', async () => {
    begin('teacher');
    nav.params = { lessonid: 'ls1' };
    const page = await open(() => h(PreviewLayout));
    store.dispatch(slices.SelectionActions.selectLesson(LESSON));
    quiz();
    store.dispatch(slices.SelectionActions.updateModuleResource({ lessonlearningid: 'v1' }));
    store.dispatch(slices.ResultActions.updateResult({ ...(store.getState().result as object), maxScore: 3, score: 2, percentage: 66 } as never));
    await page.close();
    const { selection } = store.getState() as any;
    assert.equal(selection.selectedLesson, undefined);
    assert.equal(slices.getSelectedModule(store.getState()), undefined);
    assert.equal(selection.moduleResource, undefined);
    assert.ok(!store.getState().result.maxScore);
  });

  await check('the strip says nothing is saved, and Close leaves', async () => {
    begin('teacher');
    left.length = 0;
    const page = await open(inPreview(PreviewStrip));
    assert.ok(JSON.stringify(page.r.toJSON()).includes('teacher.preview.note'));
    const close = byTestId(page, 'preview-close');
    assert.equal(close.props.accessibilityLabel ?? close.props.label, 'button.close');
    act(() => close.props.onPress());
    assert.deepEqual(left, ['left']);
  });

  await check('the frame counts the strip with the offline bar, and nothing more without it', async () => {
    let seen = -1;
    const Probe = () => {
      seen = React.useContext(OfflineBannerHeightContext) as number;
      return null;
    };
    const draw = async (below: boolean, offline: boolean) => {
      begin('teacher');
      nav.offline = offline;
      const page = await open(() =>
        h(OfflineBannerFrame, { below: below ? () => h(RN.View) : undefined }, h(Probe)),
      );
      // The bar tells its height once it is measured.
      const bar = page.r.root.findAll((n: any) => typeof n.props.onHeightChange === 'function')[0];
      await act(async () => bar.props.onHeightChange(44));
      return page;
    };
    await draw(false, false);
    assert.equal(seen, 0);
    await draw(false, true);
    assert.equal(seen, 44);
    for (const offline of [false, true]) {
      const page = await draw(true, offline);
      const holder = page.r.root.findAll((n: any) => n.type === RN.View && typeof n.props.onLayout === 'function' && n.props.style === undefined)[0];
      assert.ok(holder);
      await act(async () => holder.props.onLayout({ nativeEvent: { layout: { height: 57.4 } } }));
      assert.equal(seen, (offline ? 44 : 0) + 57);
    }
  });

  await check('Scores stays lit while a lesson is looked at', () => {
    assert.equal(activeNavRouteName('preview'), 'scores/index');
    for (const path of ['/teacher/preview', '/teacher/preview/quiz']) {
      assert.equal(isNavItemCurrent({ route: '/teacher/scores' }, path), true, path);
      assert.equal(isNavItemCurrent({ route: '/teacher', exact: true }, path), false, path);
    }
  });
});
