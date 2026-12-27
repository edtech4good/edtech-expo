/**
 * The pages a teacher looks at as learners see them: what stands when one of
 * them cannot be drawn, what is left when there is nothing to show or no
 * history to go back through, their header bar and the phone's own.
 *
 * Plain script run by `tsx`. Exits non-zero on the first failure.
 */
import {
  act,
  around,
  assert,
  begin,
  drawing,
  check,
  h,
  main,
  nav,
  ok,
  open,
  phone,
  release,
  row,
  serve,
  server,
  settle,
  slices,
  state,
  store,
  video,
  whole,
  LESSON,
} from './support/previewWorld';
import React from 'react';

const RN = require('react-native-web');
const { LearnerRoutesContext, LEARNER_ROUTES } = require('../../learnerRoutes');
const { previewRoutes } = require('../preview/addresses');
const { goBackOrHome } = require('../../goBackOrHome');
const Leave = require('../../Leave').default;
const LessonScreen = require('../../Lesson/LessonScreen').default;
const LessonSelectionScreen = require('../../LessonSelection/LessonSelectionScreen').default;
const ResultScreen = require('../../Result/ResultScreen').default;
const PreviewStack = require('../preview/PreviewStack').default;
const { PreviewLesson, PreviewQuiz, PreviewResult, PreviewVideo } = require('../preview/PreviewPages');
const PreviewLayout = require('../../../../app/(app)/teacher/preview/_layout').default;
const HomeStack = require('../../../../app/(app)/(home)/home/_layout').default;
const { TeacherPagesActions } = require('../../../redux/slices/TeacherPagesSlice');

const left: string[] = [];
const PREVIEW = () => previewRoutes('ls1', () => left.push('left'));
const inPreview = (screen: any, routes = PREVIEW()) => () =>
  h(LearnerRoutesContext.Provider, { value: routes }, h(screen));
const first = (page: any, test: (n: any) => boolean) => page.r.root.findAll(test, { deep: false })[0];
const byTestId = (page: any, id: string) =>
  first(page, n => n.props.testID === id && typeof n.props.onPress === 'function');
const redirects = (page: any) => page.r.root.findAll((n: any) => n.type === 'redirect').map((n: any) => n.props.href);
/** Runs with React's printing of what a boundary caught turned off. */
const quietly = async (run: () => Promise<void>) => {
  const { error } = console;
  console.error = () => undefined;
  try {
    await run();
  } finally {
    console.error = error;
  }
};

const broken = { page: true };
const Page = () => {
  if (broken.page) throw new Error('the page cannot be drawn');
  return h(RN.View, { testID: 'preview-page' });
};
const has = (page: any, id: string) => page.r.root.findAll((n: any) => n.props.testID === id).length > 0;

/** The preview with a page that throws, opened over a lesson chosen by the teacher. */
async function failing() {
  begin('teacher');
  broken.page = true;
  nav.params = { lessonid: 'ls1' };
  around.page = Page;
  around.history = 2;
  store.dispatch(TeacherPagesActions.save({ ownerId: 'teacher', key: 'lesson/s1/ls1', data: {}, savedAt: 1 }));
  store.dispatch(slices.SelectionActions.selectLesson(LESSON));
  store.dispatch(slices.SelectionActions.selectModule({ lessonquizid: 'z1', lessonquizname: 'Check' }));
  return open(() => h(PreviewLayout));
}
const kept = () => Object.keys(store.getState().teacherPages.entries);

main(async () => {
  await check('a page that throws leaves the message with Back and Retry, and what is kept stays', () =>
    quietly(async () => {
      const page = await failing();
      assert.ok(has(page, 'teacher-unavailable-message'));
      assert.ok(has(page, 'teacher-unavailable-retry'));
      assert.ok(has(page, 'teacher-unavailable-back'));
      assert.deepEqual(kept(), ['lesson/s1/ls1']);
      broken.page = false;
      await act(async () => byTestId(page, 'teacher-unavailable-retry').props.onPress());
      assert.ok(has(page, 'preview-page'));
      assert.deepEqual(kept(), ['lesson/s1/ls1']);
    }),
  );

  await check('Back from that message goes to the page before, and nothing is chosen', () =>
    quietly(async () => {
      const page = await failing();
      await act(async () => byTestId(page, 'teacher-unavailable-back').props.onPress());
      assert.deepEqual(around.did, ['goBack']);
      // Going back takes the preview's layout down.
      await page.close();
      assert.equal((store.getState() as any).selection.selectedLesson, undefined);
      assert.equal(slices.getSelectedModule(store.getState()), undefined);
    }),
  );

  await check('that message leaves the phone\'s own bar free', () =>
    quietly(async () => {
      phone.top = 24;
      begin('teacher');
      phone.top = 24;
      broken.page = true;
      around.page = Page;
      const page = await open(() => h(PreviewLayout));
      assert.ok(page.r.root.findAll((n: any) => n.type === RN.View && n.props.style?.paddingTop === 24).length === 1);
    }),
  );

  const BROKEN = { ...LESSON, lessonpractices: 5 };
  const cached = (id = 'ls1') => (store.getState() as any).lessonCache.byId[id];
  const lessonShown = (page: any) => has(page, 'activity-row-practice-p1');
  const retry = async (page: any) => {
    await act(async () => byTestId(page, 'teacher-unavailable-retry').props.onPress());
    await settle();
  };
  /** The preview's layout with `inside` as the stack's pages, over a kept copy of the lesson. */
  const withCopy = async (inside: React.ComponentType, copy: unknown, sent: unknown = LESSON) => {
    begin('teacher');
    serve('lesson/ls1/learning', ok(sent));
    nav.params = { lessonid: 'ls1' };
    around.page = inside;
    store.dispatch(slices.LessonCacheActions.removeCachedLesson('ls1'));
    store.dispatch(slices.LessonCacheActions.cacheLesson(copy as never));
    return open(() => h(PreviewLayout));
  };

  await check('a lesson\'s page that threw on a kept, broken copy: one press of Retry shows the lesson', () =>
    quietly(async () => {
      // What the server sends is what the device keeps.
      const page = await withCopy(PreviewLesson, BROKEN, BROKEN);
      assert.ok(has(page, 'teacher-unavailable-message'));
      assert.equal(cached().lessonpractices, 5);
      serve('lesson/ls1/learning', ok(LESSON));
      // The server takes a while, so what is kept is drawn first.
      server.hold = true;
      await retry(page);
      server.hold = false;
      await release();
      assert.ok(!has(page, 'teacher-unavailable-message'), 'one press is enough');
      assert.ok(lessonShown(page));
      assert.deepEqual(cached().lessonpractices, LESSON.lessonpractices);
    }),
  );

  await check('without a connection Retry asks for one, not the same message again', () =>
    quietly(async () => {
      begin('teacher');
      nav.params = { lessonid: 'ls1' };
      around.page = PreviewLesson;
      store.dispatch(slices.LessonCacheActions.removeCachedLesson('ls1'));
      store.dispatch(slices.LessonCacheActions.cacheLesson(BROKEN as never));
      serve('lesson/ls1/learning', { network: true });
      const page = await open(() => h(PreviewLayout));
      assert.ok(has(page, 'teacher-unavailable-message'));
      await retry(page);
      assert.ok(!has(page, 'teacher-unavailable-message'));
      assert.ok(has(page, 'content-unavailable-message'));
      assert.ok(JSON.stringify(page.r.toJSON()).includes('screen.offline.needsConnection'));
      assert.equal(cached(), undefined);
    }),
  );

  await check('the right answer came while the message stood: Retry without a connection shows it', () =>
    quietly(async () => {
      server.hold = false;
      // Drawn from the kept copy before the answer comes.
      begin('teacher');
      nav.params = { lessonid: 'ls1' };
      around.page = PreviewLesson;
      store.dispatch(slices.LessonCacheActions.cacheLesson(BROKEN as never));
      server.hold = true;
      const page = await open(() => h(PreviewLayout));
      server.hold = false;
      await release();
      assert.ok(has(page, 'teacher-unavailable-message'));
      const good = cached();
      assert.deepEqual(good.lessonpractices, LESSON.lessonpractices);
      serve('lesson/ls1/learning', { network: true });
      await retry(page);
      assert.ok(lessonShown(page));
      assert.strictEqual(cached(), good);
    }),
  );

  await check('the server sends the same broken lesson again: one Retry is enough after the right one', () =>
    quietly(async () => {
      begin('teacher');
      nav.params = { lessonid: 'ls1' };
      around.page = PreviewLesson;
      store.dispatch(slices.LessonCacheActions.cacheLesson(BROKEN as never));
      serve('lesson/ls1/learning', ok(JSON.parse(JSON.stringify(BROKEN))));
      server.hold = true;
      const page = await open(() => h(PreviewLayout));
      server.hold = false;
      await release();
      serve('lesson/ls1/learning', ok(LESSON));
      server.hold = true;
      await retry(page);
      server.hold = false;
      await release();
      assert.ok(lessonShown(page), 'one press is enough');
    }),
  );

  for (const before of [true, false]) {
    await check(`the quiz page threw${before ? ' after the lesson had once' : ''}: Retry leaves the kept lessons alone`, () =>
      quietly(async () => {
        let quizOpen = false;
        const Either = () => h(quizOpen ? PreviewQuiz : PreviewLesson);
        // In one run the lesson's page first fails for a moment on a good copy,
        // so what the server sends again is what it failed on. In the other it
        // never fails: nothing is noted, and nothing may be dropped.
        begin('teacher');
        drawing.fails = before;
        nav.params = { lessonid: 'ls1' };
        around.page = Either;
        store.dispatch(slices.LessonCacheActions.cacheLesson({ ...LESSON, lessonid: 'ls2' } as never));
        store.dispatch(slices.LessonCacheActions.cacheLesson(LESSON as never));
        const page = await open(() => h(PreviewLayout));
        if (before) {
          assert.ok(has(page, 'teacher-unavailable-message'), 'the lesson fails');
          drawing.fails = false;
          await retry(page);
        }
        assert.ok(lessonShown(page));
        const [good, other] = [cached(), cached('ls2')];
        assert.ok(good && other);

        const bad = row('lessonquiz', 1) as any;
        bad.question = { ...bad.question, questionobject: { ...bad.question.questionobject, questionoptions: 5 } };
        serve('question/quiz/z1', ok([bad]));
        quizOpen = true;
        nav.params = { lessonid: 'ls1', lessonquizid: 'z1', name: 'Check' };
        await page.rerender();
        assert.ok(has(page, 'teacher-unavailable-message'), 'the quiz page fails');

        serve('lesson/ls1/learning', { network: true });
        quizOpen = false;
        nav.params = { lessonid: 'ls1' };
        await retry(page);
        assert.strictEqual(cached(), good);
        assert.strictEqual(cached('ls2'), other);
        assert.ok(lessonShown(page));
      }),
    );
  }

  await check('no lesson in the address: the preview leaves; a learner is sent home', async () => {
    begin('teacher');
    left.length = 0;
    let page = await open(inPreview(LessonSelectionScreen, previewRoutes(undefined, () => left.push('left'))));
    assert.deepEqual([left, redirects(page)], [['left'], []]);
    begin('learner');
    left.length = 0;
    page = await open(() => h(LessonSelectionScreen));
    assert.deepEqual([left, redirects(page)], [[], ['/home/subjects']]);
  });

  await check('leaving an empty page waits until the pass that drew it is over', async () => {
    begin('teacher');
    let told = 0;
    const leave = () => {
      told += 1;
    };
    const TestRenderer = require('react-test-renderer');
    let drawn: any;
    act(() => {
      drawn = TestRenderer.create(h(Leave, { leave }));
    });
    assert.equal(told, 0);
    await settle();
    assert.equal(told, 1);
    act(() => drawn.unmount());
  });

  await check('no result to show: a lesson\'s goes to the lesson, a module quiz\'s leaves', async () => {
    begin('teacher');
    left.length = 0;
    nav.params = { lessonid: 'ls1' };
    let page = await open(inPreview(PreviewResult));
    assert.deepEqual([left, redirects(page)], [[], [PREVIEW().lessons]]);
    begin('teacher');
    nav.params = { kind: 'level', levelid: 'L1' };
    page = await open(inPreview(PreviewResult));
    assert.deepEqual([left, redirects(page)], [['left'], []]);
  });

  await check('a module quiz\'s result loaded again leaves only once the app\'s address says so, once', async () => {
    begin('teacher');
    left.length = 0;
    nav.params = { kind: 'level', levelid: 'L1' };
    whole.params = {};
    const page = await open(inPreview(PreviewResult));
    assert.deepEqual([left, redirects(page)], [[], []]);
    assert.equal(page.r.toJSON(), null);
    whole.params = { kind: 'level', levelid: 'L1' };
    await page.rerender();
    await page.rerender();
    assert.deepEqual([left, redirects(page)], [['left'], []]);
  });

  await check('a result with no right answer is still a result: its page is drawn', async () => {
    for (const params of [{ lessonid: 'ls1' }, { kind: 'level', levelid: 'L1' }] as Record<string, string>[]) {
      begin('teacher');
      left.length = 0;
      nav.params = params;
      store.dispatch(slices.ResultActions.updateResult({ score: 0, maxScore: 3, percentage: 0, hasPassed: false }));
      const page = await open(inPreview(PreviewResult));
      assert.equal(page.r.root.findAll((n: any) => typeof n.type !== 'string' && n.type === ResultScreen).length, 1);
      assert.deepEqual([left, redirects(page), nav.went], [[], [], []]);
    }
  });

  await check('a module quiz\'s result without history leaves the preview', async () => {
    begin('teacher');
    nav.canGoBack = false;
    left.length = 0;
    nav.params = { kind: 'level', levelid: 'L1' };
    const page = await open(inPreview(ResultScreen));
    const press = page.r.root.findAll((n: any) => typeof n.props.onFinish === 'function')[0].props.onFinish;
    act(() => press());
    assert.deepEqual([left, nav.went], [['left'], []]);
  });

  await check('Back from a page that has nothing: history first, then where the map says, and home for a learner', async () => {
    const go = (canGoBack: boolean, leave?: () => void) => {
      nav.went.length = 0;
      left.length = 0;
      goBackOrHome({ canGoBack: () => canGoBack }, leave);
      return [nav.went.slice(), left.slice()];
    };
    const leave = () => left.push('left');
    assert.deepEqual(go(true, leave), [[['back']], []]);
    assert.deepEqual(go(false, leave), [[], ['left']]);
    assert.deepEqual(go(false), [[['replace', '/home/subjects']], []]);
    // The lesson's page that cannot be shown gives its Back the map's way out.
    begin('teacher');
    nav.canGoBack = false;
    left.length = 0;
    nav.params = { lessonid: 'gone' };
    serve('lesson/gone/learning', { status: 404 });
    const page = await open(inPreview(LessonSelectionScreen));
    const back = first(page, n => typeof n.props.onBack === 'function');
    act(() => back.props.onBack());
    assert.deepEqual(left, ['left']);
  });

  await check('the video\'s close: to the preview\'s lesson without history; a learner goes back', async () => {
    const close = async (who: 'teacher' | 'learner', canGoBack: boolean) => {
      begin(who);
      nav.canGoBack = canGoBack;
      store.dispatch(slices.SelectionActions.selectModule({ lessonlearningid: 'v1', lessonlearningname: 'A film' }));
      const page = await open(who === 'teacher' ? inPreview(LessonScreen) : () => h(LessonScreen));
      const press = first(page, n => typeof n.props.onClosePress === 'function').props.onClosePress;
      nav.went.length = 0;
      act(() => press());
      return nav.went.slice();
    };
    assert.deepEqual(await close('teacher', false), [['replace', PREVIEW().lessons]]);
    assert.deepEqual(await close('teacher', true), [['back']]);
    assert.deepEqual(await close('learner', false), [['back']]);
    assert.ok(video.props, 'the stand-in for the player was drawn');
  });

  await check('the phone\'s bar over the video page is left free once, online and offline', async () => {
    for (const offline of [false, true]) {
      begin('teacher');
      phone.top = 24;
      nav.offline = offline;
      store.dispatch(slices.SelectionActions.selectModule({ lessonlearningid: 'v1', lessonlearningname: 'A film' }));
      const page = await open(inPreview(PreviewVideo));
      const bar = first(page, n => typeof n.props.onHeightChange === 'function').props;
      const strip = first(page, n => n.type === RN.View && n.props.testID === 'preview-strip').props;
      const above = (bar.visible ? bar.topInset : 0) + (strip.style.paddingTop - strip.style.paddingBottom);
      assert.equal(above, 24, offline ? 'offline' : 'online');
    }
    // Under a header, nothing more is left free.
    begin('teacher');
    phone.top = 24;
    nav.params = { lessonid: 'ls1' };
    const page = await open(inPreview(PreviewLesson));
    const strip = first(page, n => n.type === RN.View && n.props.testID === 'preview-strip').props;
    assert.equal(strip.style.paddingTop, strip.style.paddingBottom);
  });

  await check('Android\'s arrow on the result leaves only where there is nothing to go back to', async () => {
    const os = state.os;
    state.os = 'android';
    try {
      begin('teacher');
      around.history = 1;
      nav.params = { lessonid: 'ls1' };
      const page = await open(() => h(PreviewStack));
      const { headerLeft } = first(page, n => n.type === 'stack-screen' && n.props.name === 'result').props.options;
      assert.equal(headerLeft({ canGoBack: true }).props.onPress, undefined);
      act(() => headerLeft({ canGoBack: false }).props.onPress());
      assert.deepEqual(around.did, [['reset', { index: 0, routes: [{ name: 'scores/[lessonid]', params: { lessonid: 'ls1' } }] }]]);
    } finally {
      state.os = os;
    }
  });

  await check('the learner\'s header: the lesson\'s and the practice\'s options, the preview\'s and the learner\'s alike', async () => {
    const os = state.os;
    try {
      for (const platform of ['web', 'android']) {
        state.os = platform;
        begin('learner', 'corporate');
        state.isCorporate = true;
        const home = await open(() => h(HomeStack));
        const options = (page: any, name: string) =>
          first(page, n => n.type === 'stack-screen' && n.props.name === name).props.options;
        const lesson = options(home, 'lessons/index');
        if (platform === 'web') {
          assert.equal(lesson.headerLeft().props.fallback, '/home/levels');
        } else {
          assert.equal(lesson.headerLeft({ canGoBack: false }), null);
          assert.ok(lesson.headerLeft({ canGoBack: true }));
        }
        const preview = await open(() => h(PreviewStack));
        for (const [name, ofHome] of [['practice', 'practices/[id]'], ['quiz', 'quizzes/[id]']]) {
          const [a, b] = [options(preview, name), options(home, ofHome)];
          assert.equal(a.headerTitleStyle.fontSize, 18, `${platform} ${name}`);
          assert.ok(a.headerStyle.backgroundColor, `${platform} ${name}`);
          assert.deepEqual(a.headerTitleStyle, b.headerTitleStyle);
          assert.deepEqual(a.headerStyle, b.headerStyle);
        }
        // The quiz's right side is its own, empty until the page sets its counter.
        for (const quiz of [options(home, 'quizzes/[id]'), options(preview, 'quiz')]) {
          assert.equal(typeof quiz.headerRight, 'function', platform);
          assert.equal(quiz.headerRight(), undefined, platform);
        }
      }
    } finally {
      state.os = os;
    }
  });
});
