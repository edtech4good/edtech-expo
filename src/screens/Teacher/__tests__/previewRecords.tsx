/**
 * Nothing a teacher does in a lesson is recorded, and a learner's work is
 * recorded as it is: the video, practice, lesson quiz and module quiz screens,
 * taken to their end, over the app's real store, data hooks, queue of results,
 * awards check and Api class.
 *
 * Plain script run by `tsx`. Exits non-zero on the first failure.
 */
import {
  act,
  answer,
  assert,
  begin,
  calls,
  check,
  done,
  film,
  h,
  main,
  nav,
  ok,
  open,
  option,
  row,
  serve,
  server,
  settle,
  signInAs,
  slices,
  store,
  video,
} from './support/previewWorld';
import React from 'react';

const PracticeScreen = require('../../Practice/PracticeScreen').default;
const QuizScreen = require('../../Quiz/QuizScreen').default;
const LessonScreen = require('../../Lesson/LessonScreen').default;
const { submitResult, queueLearningProgress, flushPendingResults } = require('../../../services/pendingResults');
const useActivityProgress = require('../../../services/hooks/useActivityProgress').default;

const select = (module: object) => store.dispatch(slices.SelectionActions.selectModule(module));

const SAVES: Record<string, unknown> = {
  'result/lesson/practice/p1': ok({}),
  'result/lesson/quiz/z1': ok({}),
  'result/level/quiz/L1': ok({}),
  'lesson/learning/v1/progress': ok({}),
};
const serveSaves = () => {
  for (const [path, served] of Object.entries(SAVES)) serve(path, served as never);
  serve('student/awards/overview', ok({ levels: [] }));
};

const JOURNEYS: Record<string, () => Promise<void>> = {
  'a video watched to its end': async () => {
    select({ lessonlearningid: 'v1', lessonlearningname: 'A film' });
    const page = await open(() => h(LessonScreen));
    await act(async () => {
      video.props.onPlaybackStatusUpdate({ isLoaded: true, positionMillis: 20000, durationMillis: 20000, didJustFinish: true, isPlaying: false });
    });
    await settle();
    await page.close();
  },
  'a video without a file': async () => {
    serve('lesson/learning/v1', ok(film('')));
    select({ lessonlearningid: 'v1', lessonlearningname: 'A film' });
    const page = await open(() => h(LessonScreen));
    await settle();
    await page.close();
  },
  'a practice': async () => {
    select({ lessonpracticeid: 'p1', lessonpracticename: 'Practise' });
    const page = await open(() => h(PracticeScreen));
    await answer(page);
    await answer(page);
    await page.close();
  },
  'a lesson quiz': async () => {
    select({ lessonquizid: 'z1', lessonquizname: 'Check' });
    const page = await open(() => h(QuizScreen));
    await answer(page);
    await answer(page);
    await answer(page);
    await page.close();
  },
  'a module quiz': async () => {
    nav.params = { kind: 'level', levelid: 'L1' };
    const page = await open(() => h(QuizScreen));
    await answer(page);
    await answer(page);
    await page.close();
  },
};

const recorded = (who: string) => ({
  saves: calls.filter(c => c.method !== 'GET'),
  awardsAsked: calls.filter(c => c.url === 'student/awards/overview').length,
  queue: store.getState().pendingResult.items,
  // As it is written to disk: a mark without a value has no key.
  progress: JSON.parse(JSON.stringify(store.getState().activityProgress.byUser[who] ?? {})),
  notices: nav.notices,
});

const NOTHING = { saves: [], awardsAsked: 0, queue: [], progress: {}, notices: 0 };
const T = 1700000000000;
const right = (questionid: string, kind: string, n: number) => ({
  answer: { v: 1, choice: ['b'] },
  iscorrect: true,
  [`${kind}questionid`]: `${kind}${n}`,
  questionid,
});
const answered = (kind: string, n: number) => [`${kind}questionid`, `${kind}${n}`];
const CHOICE = { v: 1, type: 'choice', selected: ['00000000-0000-4000-8000-0000000000a2'] };
const result = (n: number, kind: string, extra: object) => ({
  iscorrect: true,
  ...Object.fromEntries([answered(kind, n)]),
  questionid: `q${n}`,
  answer: CHOICE,
  ...extra,
});
const post = (url: string, body: object) => ({ method: 'POST', url, body });
const attempt = (results: object[]) => ({ starttime: T, result: results, endtime: T });
const watched = (length: number, time: number) => ({ content_length: length, date: T, ended: true, time });

/** What each journey of a learner sends and keeps, whole. */
const LEARNER: Record<string, { saves: object[]; awardsAsked: number; progress: object }> = {
  'a video watched to its end': {
    saves: [post('lesson/learning/v1/progress', watched(20000, 20000))],
    awardsAsked: 0,
    progress: { v1: { status: 'done', progress: 100 } },
  },
  'a video without a file': {
    saves: [post('lesson/learning/v1/progress', watched(0, 0))],
    awardsAsked: 0,
    progress: { v1: { status: 'done' } },
  },
  'a practice': {
    saves: [
      post('result/lesson/practice/p1', attempt([1, 2].map(n => result(n, 'lessonpractice', { tries: 1, lessonpracticeid: 'x' })))),
    ],
    awardsAsked: 1,
    progress: { p1: { status: 'done' } },
  },
  'a lesson quiz': {
    saves: [post('result/lesson/quiz/z1', attempt([1, 2, 3].map(n => result(n, 'lessonquiz', { lessonquizid: 'x' }))))],
    awardsAsked: 1,
    progress: { z1: { status: 'done' } },
  },
  'a module quiz': {
    saves: [post('result/level/quiz/L1', attempt([1, 2].map(n => result(n, 'levelquiz', {}))))],
    awardsAsked: 1,
    progress: { L1: { status: 'done', bestPercentage: 100, syncSeq: 2, awaitingSync: false } },
  },
};

main(async () => {
  for (const look of ['corporate', 'kids'] as const) {
    for (const [name, journey] of Object.entries(JOURNEYS)) {
      await check(`teacher, ${look}, ${name}: nothing is sent, kept or said`, async () => {
        begin('teacher', look);
        const progress = JSON.stringify(store.getState().activityProgress);
        serveSaves();
        await journey();
        assert.deepEqual(recorded('teacher'), NOTHING);
        assert.equal(JSON.stringify(store.getState().activityProgress), progress);
      });
    }
  }

  await check('teacher, without a connection to save over: still nothing kept and no notice', async () => {
    begin('teacher');
    for (const path of Object.keys(SAVES)) serve(path, { network: true });
    await JOURNEYS['a lesson quiz']();
    assert.deepEqual(recorded('teacher'), NOTHING);
  });

  for (const [name, journey] of Object.entries(JOURNEYS)) {
    await check(`learner, ${name}: sent and kept as before`, async () => {
      // A learner of their own for each, so that only this journey's marks are there.
      const id = `learner ${name}`;
      begin('learner', 'corporate', id);
      serveSaves();
      await journey();
      assert.deepEqual(recorded(id), { ...LEARNER[name], queue: [], notices: 0 });
    });
  }

  await check('learner, without a connection to save over: kept on the device and said', async () => {
    begin('learner', 'corporate', 'learner offline');
    for (const path of Object.keys(SAVES)) serve(path, { network: true });
    await JOURNEYS['a lesson quiz']();
    assert.equal(recorded('learner offline').notices, 1);
    assert.equal(store.getState().pendingResult.items.length, 1);
  });

  await check('staff are asked for no progress and shown none, and nothing is "not sent yet"', async () => {
    begin('teacher');
    let seen: ReturnType<typeof useActivityProgress> | undefined;
    const Probe = () => {
      seen = useActivityProgress('ls1');
      return null;
    };
    await open(() => h(Probe));
    assert.deepEqual([...calls], []);
    assert.equal(seen!.statusFor('z1'), 'todo');
    assert.equal(seen!.unsyncedFor('z1'), false);

    begin('learner');
    await open(() => h(Probe));
    assert.deepEqual(calls.map(c => c.url), ['lesson/ls1/activities/progress']);
  });

  await check('an old item without an owner stays through a teacher and goes with a learner', async () => {
    begin('teacher');
    serveSaves();
    const old = { id: 'old', kind: 'quiz', lessonId: 'z1', payload: { starttime: 1, endtime: 2, result: [] }, queuedAt: Date.now(), attempts: 0, ownerId: null };
    store.dispatch(slices.PendingResultActions.enqueueResult(old));
    const api = require('./support/previewWorld').api;
    await flushPendingResults(api);
    assert.deepEqual(await submitResult(api, { kind: 'quiz', lessonId: 'z1', payload: { starttime: 3, endtime: 4, result: [] } }), { synced: true });
    queueLearningProgress(api, 'v1', { content_length: 1, date: 1, ended: true, time: 1 });
    await settle();
    assert.deepEqual([...calls], []);
    assert.deepEqual(store.getState().pendingResult.items, [old]);

    signInAs('learner');
    await flushPendingResults(api);
    assert.deepEqual(calls, [{ method: 'POST', url: 'result/lesson/quiz/z1', body: old.payload }]);
    assert.deepEqual(store.getState().pendingResult.items, []);
  });
});
