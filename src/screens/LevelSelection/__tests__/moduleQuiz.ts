/**
 * The module quiz row and footer rules (moduleQuiz.ts, nextStep.ts) and the
 * stores they read: how each status becomes a text and a treatment, when the
 * quiz is the next step, what the footer says, the on-device status after an
 * attempt, and the progress store's merge of the server's `levelquiz`.
 *
 * English wording is read from en.json (so a changed string fails here); the
 * Khmer fixture is invented opaque runs of the Khmer block, long enough to
 * wrap, standing in for the PM's real strings.
 *
 * Plain script run by `tsx` (package.json `test:modulequiz`). Exits non-zero
 * on the first failed check.
 */
import assert from 'node:assert/strict';
import en from '../../../locales/en.json';
import {
  hasQueuedModuleQuiz,
  isModuleQuizUnsynced,
  localAttemptStatus,
  moduleQuizDisplay,
  MODULE_QUIZ_KEYS,
  moduleQuizRowModel,
  type ModuleQuizState,
  type TextRef,
} from '../moduleQuiz';
import { pickLevelNextStep, pickNextStep } from '../../LessonSelection/nextStep';
import {
  activityProgressSlice,
  ActivityProgressActions,
} from '../../../redux/slices/ActivityProgressSlice';
import {
  levelStepsSlice,
  LevelStepsActions,
} from '../../../redux/slices/LevelStepsSlice';
import { khmer } from '../../../transforms/__tests__/contentFixtures';

let passed = 0;
function check(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`ok  ${name}`);
  } catch (e) {
    console.error(`FAIL ${name}`);
    throw e;
  }
}

// ---- a translator over en.json, and over a Khmer fixture ------------------

type Tree = { [k: string]: string | Tree };
const lookup = (tree: Tree, key: string): string | undefined => {
  let node: string | Tree | undefined = tree;
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || node === null) return undefined;
    node = node[part];
  }
  return typeof node === 'string' ? node : undefined;
};
const fill = (text: string, params: Record<string, number> = {}) =>
  text.replace(/\{\{(\w+)\}\}/g, (_m, k) => String(params[k]));
const english = (ref: TextRef): string => {
  const base = lookup(en as Tree, ref.key);
  const plural =
    ref.params?.count !== undefined && ref.params.count !== 1
      ? lookup(en as Tree, `${ref.key}_plural`)
      : undefined;
  const text = plural ?? base;
  assert.ok(text, `en.json has ${ref.key}`);
  return fill(text, ref.params);
};
// Long Khmer lines (about 70 code points), each keeping its placeholder.
const KM_LINES: Record<string, string> = {
  [MODULE_QUIZ_KEYS.todo]: `${khmer(40, 0x1780)} {{pass}}% ${khmer(30, 0x17a0)}`,
  [MODULE_QUIZ_KEYS.next]: `${khmer(35, 0x1790)} ${khmer(35, 0x17b0)}`,
  [MODULE_QUIZ_KEYS.inProgress]: `${khmer(30, 0x1785)} {{percent}}% ${khmer(40, 0x17a5)}`,
  [MODULE_QUIZ_KEYS.done]: `${khmer(25, 0x1782)} {{percent}}%`,
  [MODULE_QUIZ_KEYS.questions]: `${khmer(8, 0x1794)} {{count}}`,
};
const khmerText = (ref: TextRef): string => fill(KM_LINES[ref.key], ref.params);

const quiz = (over: Partial<ModuleQuizState> = {}): ModuleQuizState => ({
  questionCount: 12,
  status: 'todo',
  unsynced: false,
  ...over,
});

// ---- the row ---------------------------------------------------------------

check('no quiz: no row', () => {
  assert.equal(moduleQuizRowModel(null, false), null);
  assert.equal(moduleQuizRowModel(null, true), null);
});

check('todo before the lessons are done: best after the lessons, pass at 80%, not next', () => {
  const row = moduleQuizRowModel(quiz(), false)!;
  assert.equal(row.isNext, false);
  assert.equal(row.ctaKey, undefined);
  assert.equal(row.status, 'todo');
  assert.equal(english(row.statusLine), 'Best after the lessons · pass at 80%');
});

check('todo once every lesson is done: it is the next step, "Start · counts toward your certificate"', () => {
  const row = moduleQuizRowModel(quiz(), true)!;
  assert.equal(row.isNext, true);
  assert.equal(row.ctaKey, 'cta.start');
  assert.equal(english(row.statusLine), 'Start · counts toward your certificate');
});

check('inProgress shows the best percent and "try again", rounded', () => {
  const row = moduleQuizRowModel(quiz({ status: 'inProgress', bestPercentage: 66.67 }), false)!;
  assert.equal(english(row.statusLine), 'Not passed · 67% · try again');
  assert.equal(row.isNext, false);
});

check('inProgress with 0% is a real score, not "unknown"', () => {
  const row = moduleQuizRowModel(quiz({ status: 'inProgress', bestPercentage: 0 }), false)!;
  assert.equal(english(row.statusLine), 'Not passed · 0% · try again');
});

check('inProgress after every lesson is done is still the next step and keeps its line', () => {
  const row = moduleQuizRowModel(quiz({ status: 'inProgress', bestPercentage: 40 }), true)!;
  assert.equal(row.isNext, true);
  assert.equal(row.ctaKey, 'cta.continue', 'a partly done quiz says Continue, as a partly done lesson does');
  assert.equal(row.speakCta, true, 'and speaks it, since the line (Not passed) does not');
  assert.equal(english(row.statusLine), 'Not passed · 40% · try again');
});

check('speakCta: only a started, up-next quiz speaks its pill', () => {
  assert.equal(moduleQuizRowModel(quiz(), true)!.speakCta, false, 'todo next: the line already says Start');
  assert.equal(moduleQuizRowModel(quiz(), false)!.speakCta, false);
  assert.equal(moduleQuizRowModel(quiz({ status: 'inProgress' }), false)!.speakCta, false, 'not next');
  assert.equal(moduleQuizRowModel(quiz({ status: 'inProgress' }), true, false)!.speakCta, false, 'lessons unknown');
  assert.equal(moduleQuizRowModel(quiz({ status: 'done' }), true)!.speakCta, false);
});

check('inProgress with no known score drops the percent', () => {
  const row = moduleQuizRowModel(quiz({ status: 'inProgress' }), false)!;
  assert.equal(english(row.statusLine), 'Not passed · try again');
});

check('done shows "Passed · N%", is never next, whether or not the lessons are done', () => {
  for (const lessonsDone of [false, true]) {
    const row = moduleQuizRowModel(quiz({ status: 'done', bestPercentage: 90 }), lessonsDone)!;
    assert.equal(english(row.statusLine), 'Passed · 90%');
    assert.equal(row.isNext, false);
    assert.equal(row.ctaKey, undefined);
  }
  assert.equal(
    english(moduleQuizRowModel(quiz({ status: 'done' }), true)!.statusLine),
    'Passed',
  );
});

check('done on the device but not synced: the lesson step\'s amber "saved on device" line', () => {
  const row = moduleQuizRowModel(quiz({ status: 'done', bestPercentage: 85, unsynced: true }), true)!;
  assert.equal(row.unsynced, true);
  assert.equal(row.status, 'done');
  assert.equal(row.isNext, false, 'counted as done locally');
  assert.equal(row.statusLine.key, 'screen.lesson.status.unsynced');
  assert.equal(english(row.statusLine), 'Done · saved on device, not synced');
});

check('"unsynced" only shows on a done quiz: a failed attempt in the queue is just not passed', () => {
  const row = moduleQuizRowModel(quiz({ status: 'inProgress', bestPercentage: 50, unsynced: true }), false)!;
  assert.equal(row.unsynced, false);
  assert.equal(english(row.statusLine), 'Not passed · 50% · try again');
});

check('the count line pluralises: one question, many questions', () => {
  assert.equal(english(moduleQuizRowModel(quiz({ questionCount: 1 }), false)!.countText), '1 question');
  assert.equal(english(moduleQuizRowModel(quiz({ questionCount: 12 }), false)!.countText), '12 questions');
});

check('the chip reads "Module quiz"', () => {
  assert.equal(english({ key: MODULE_QUIZ_KEYS.chip }), 'Module quiz');
});

check('long Khmer lines keep their numbers and are not shortened', () => {
  const cases: Array<[ModuleQuizState, boolean]> = [
    [quiz(), false],
    [quiz(), true],
    [quiz({ status: 'inProgress', bestPercentage: 55 }), false],
    [quiz({ status: 'done', bestPercentage: 92 }), false],
  ];
  for (const [state, lessonsDone] of cases) {
    const row = moduleQuizRowModel(state, lessonsDone)!;
    const text = khmerText(row.statusLine);
    assert.ok(text.length >= 25, 'the fixture line is long');
    assert.ok(!text.includes('{{'), 'every placeholder was filled');
    if (row.statusLine.params?.percent !== undefined)
      assert.ok(text.includes(`${row.statusLine.params.percent}%`));
  }
  assert.ok(khmerText(moduleQuizRowModel(quiz(), false)!.statusLine).includes('80%'));
  assert.ok(khmerText(moduleQuizRowModel(quiz({ questionCount: 12 }), false)!.countText).includes('12'));
});

// ---- the offline queue's say -----------------------------------------------

check('unsynced: done, and a levelquiz result for this level and learner is queued', () => {
  const queued = [{ kind: 'levelquiz', lessonId: 'L1', ownerId: 'u1' }];
  assert.equal(isModuleQuizUnsynced(queued, 'L1', 'u1', 'done'), true);
  assert.equal(isModuleQuizUnsynced(queued, 'L1', 'u1', 'inProgress'), false, 'not done');
  assert.equal(isModuleQuizUnsynced(queued, 'L2', 'u1', 'done'), false, 'another level');
  assert.equal(isModuleQuizUnsynced(queued, 'L1', 'u2', 'done'), false, 'another learner');
  assert.equal(isModuleQuizUnsynced([], 'L1', 'u1', 'done'), false, 'queue empty: synced');
  const lessonQuizSameId = [{ kind: 'quiz', lessonId: 'L1', ownerId: 'u1' }];
  assert.equal(isModuleQuizUnsynced(lessonQuizSameId, 'L1', 'u1', 'done'), false, 'a lesson quiz is not a module quiz');
});

check('a finished attempt: 80% and over is done on the device, under is in progress, with the score kept', () => {
  assert.deepEqual(localAttemptStatus(80), { status: 'done', bestPercentage: 80 });
  assert.deepEqual(localAttemptStatus(100), { status: 'done', bestPercentage: 100 });
  assert.deepEqual(localAttemptStatus(79.9), { status: 'inProgress', bestPercentage: 80 });
  assert.deepEqual(localAttemptStatus(0), { status: 'inProgress', bestPercentage: 0 });
  assert.deepEqual(localAttemptStatus(66.6667), { status: 'inProgress', bestPercentage: 67 });
});

// ---- server truth vs the on-device value -----------------------------------

check('display: with the server\'s answer held and nothing queued, the server\'s status and score show', () => {
  const entry = { status: 'done' as const, bestPercentage: 100, serverStatus: 'inProgress' as const, serverBestPercentage: 60 };
  assert.deepEqual(moduleQuizDisplay(entry, false), { status: 'inProgress', bestPercentage: 60 });
});

check('display: while a result is queued, the on-device (rising) value stands', () => {
  const entry = { status: 'done' as const, bestPercentage: 100, serverStatus: 'inProgress' as const, serverBestPercentage: 60 };
  assert.deepEqual(moduleQuizDisplay(entry, true), { status: 'done', bestPercentage: 100 });
});

check('display: no server answer yet (a fresh local attempt): the on-device value shows', () => {
  assert.deepEqual(moduleQuizDisplay({ status: 'inProgress', bestPercentage: 40 }, false), { status: 'inProgress', bestPercentage: 40 });
  assert.deepEqual(moduleQuizDisplay(undefined, false), { status: 'todo' });
});

check('display: a server answer with no score yet shows no score', () => {
  const entry = { status: 'todo' as const, serverStatus: 'todo' as const };
  assert.deepEqual(moduleQuizDisplay(entry, false), { status: 'todo', bestPercentage: undefined });
});

check('queued: only this learner\'s module quiz for this level counts', () => {
  const q = [{ kind: 'levelquiz', lessonId: 'L1', ownerId: 'u1' }];
  assert.equal(hasQueuedModuleQuiz(q, 'L1', 'u1'), true);
  assert.equal(hasQueuedModuleQuiz(q, 'L2', 'u1'), false);
  assert.equal(hasQueuedModuleQuiz(q, 'L1', 'u2'), false);
  assert.equal(hasQueuedModuleQuiz([{ kind: 'quiz', lessonId: 'L1', ownerId: 'u1' }], 'L1', 'u1'), false);
});

// ---- the footer / next step ------------------------------------------------

const lessons = (...statuses: Array<'done' | 'inProgress' | 'todo'>) =>
  statuses.map((status, i) => ({ id: `ls${i + 1}`, status }));

check('next step: the first lesson that is not done, as before, when there is no quiz', () => {
  assert.deepEqual(pickLevelNextStep(lessons('done', 'inProgress', 'todo'), null), { kind: 'lesson', id: 'ls2' });
  assert.equal(pickLevelNextStep(lessons('done', 'done'), null), undefined);
  assert.equal(pickLevelNextStep([], null), undefined);
});

check('next step: lessons come before the module quiz', () => {
  assert.deepEqual(pickLevelNextStep(lessons('done', 'todo'), 'todo'), { kind: 'lesson', id: 'ls2' });
  assert.deepEqual(pickLevelNextStep(lessons('inProgress', 'done'), 'inProgress'), { kind: 'lesson', id: 'ls1' });
});

check('next step: every lesson done and the quiz not passed -> the module quiz (todo or inProgress)', () => {
  assert.deepEqual(pickLevelNextStep(lessons('done', 'done'), 'todo'), { kind: 'moduleQuiz' });
  assert.deepEqual(pickLevelNextStep(lessons('done', 'done'), 'inProgress'), { kind: 'moduleQuiz' });
});

check('next step: everything done, quiz passed -> no footer', () => {
  assert.equal(pickLevelNextStep(lessons('done', 'done'), 'done'), undefined);
});

check('next step: lessons not loaded yet (empty list, unknown) never offers the quiz', () => {
  for (const q of ['todo', 'inProgress'] as const) {
    assert.equal(pickLevelNextStep([], q, false), undefined, q);
    assert.equal(moduleQuizRowModel(quiz({ status: q }), true, false)!.isNext, false, q);
    assert.equal(moduleQuizRowModel(quiz({ status: q }), true, false)!.ctaKey, undefined, q);
  }
  // Not up next means the not-next line, not "Start · counts toward your certificate".
  assert.equal(moduleQuizRowModel(quiz(), true, false)!.statusLine.key, MODULE_QUIZ_KEYS.todo);
});

check('next step: lessons loaded and none in the list (a quiz-only module) offers the quiz', () => {
  assert.deepEqual(pickLevelNextStep([], 'todo', true), { kind: 'moduleQuiz' });
  assert.equal(moduleQuizRowModel(quiz(), true, true)!.isNext, true);
});

check('next step: lessons loaded, one not done: the lesson, not the quiz', () => {
  assert.deepEqual(pickLevelNextStep(lessons('done', 'todo'), 'todo', true), { kind: 'lesson', id: 'ls2' });
  assert.deepEqual(pickLevelNextStep(lessons('done', 'todo'), 'todo', false), { kind: 'lesson', id: 'ls2' }, 'lessons that are there still lead');
});

check('next step: the row and the footer agree (the row is next exactly when the footer opens the quiz)', () => {
  const statuses = ['todo', 'inProgress', 'done'] as const;
  for (const a of statuses)
    for (const b of statuses)
      for (const q of statuses) {
        const ls = lessons(a, b);
        const allDone = ls.every(l => l.status === 'done');
        const row = moduleQuizRowModel(quiz({ status: q }), allDone)!;
        const next = pickLevelNextStep(ls, q);
        assert.equal(row.isNext, next?.kind === 'moduleQuiz', `${a}/${b}/${q}`);
      }
});

check('pickNextStep itself is unchanged for a lesson (first openable, not done)', () => {
  const steps = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const st: Record<string, 'done' | 'inProgress' | 'todo'> = { a: 'done', b: 'todo', c: 'todo' };
  assert.equal(pickNextStep(steps, id => st[id], s => s.id !== 'b')?.id, 'c');
});

// ---- the progress store ----------------------------------------------------

const reduce = activityProgressSlice.reducer;
const empty = { byUser: {} as Record<string, Record<string, any>> };
const levelSteps = (levelquiz: unknown) =>
  ({ levelid: 'L1', pass_percentage: 80, levelquiz, lessons: [] }) as any;

check('server answer with a module quiz: status, count and best score are kept under the levelid', () => {
  const s = reduce(
    empty,
    ActivityProgressActions.mergeServerLevel({
      userId: 'u1',
      response: levelSteps({ status: 'inProgress', attempts: 2, best_percentage: 62.5, question_count: 12 }),
    }),
  );
  assert.deepEqual(s.byUser.u1.L1, {
    status: 'inProgress',
    progress: undefined,
    questionCount: 12,
    bestPercentage: 63,
    serverStatus: 'inProgress',
    serverBestPercentage: 63,
  });
});

check('server answer with levelquiz null or missing writes no entry', () => {
  for (const levelquiz of [null, undefined]) {
    const s = reduce(empty, ActivityProgressActions.mergeServerLevel({ userId: 'u1', response: levelSteps(levelquiz) }));
    assert.equal(s.byUser.u1.L1, undefined);
  }
});

check('a local pass is not downgraded by an older server answer, and the best score only goes up', () => {
  let s = reduce(
    empty,
    ActivityProgressActions.markLocal({ userId: 'u1', activityId: 'L1', status: 'done', bestPercentage: 90 }),
  );
  s = reduce(
    s,
    ActivityProgressActions.mergeServerLevel({
      userId: 'u1',
      response: levelSteps({ status: 'inProgress', attempts: 1, best_percentage: 50, question_count: 12 }),
    }),
  );
  assert.equal(s.byUser.u1.L1.status, 'done');
  assert.equal(s.byUser.u1.L1.bestPercentage, 90);
  s = reduce(s, ActivityProgressActions.markLocal({ userId: 'u1', activityId: 'L1', status: 'inProgress', bestPercentage: 30 }));
  assert.equal(s.byUser.u1.L1.bestPercentage, 90, 'a worse retake does not lower it');
});

check('a failed local attempt of 0% is kept as 0, not dropped', () => {
  const s = reduce(
    empty,
    ActivityProgressActions.markLocal({ userId: 'u1', activityId: 'L1', status: 'inProgress', bestPercentage: 0 }),
  );
  assert.equal(s.byUser.u1.L1.bestPercentage, 0);
});

check('the server\'s own answer is kept apart and overwrites; a local attempt sets it aside until the next answer', () => {
  let s = reduce(
    empty,
    ActivityProgressActions.mergeServerLevel({
      userId: 'u1',
      response: levelSteps({ status: 'inProgress', attempts: 1, best_percentage: 60, question_count: 12 }),
    }),
  );
  assert.equal(s.byUser.u1.L1.serverStatus, 'inProgress');
  assert.equal(s.byUser.u1.L1.serverBestPercentage, 60);
  s = reduce(s, ActivityProgressActions.markLocal({ userId: 'u1', activityId: 'L1', status: 'done', bestPercentage: 100 }));
  assert.equal(s.byUser.u1.L1.serverStatus, undefined, 'cleared by a local attempt');
  assert.equal(s.byUser.u1.L1.bestPercentage, 100);
  // The result is accepted; the server marked it lower, and an answer begun after that replaces what is shown (the local value is still kept apart).
  s = reduce(s, ActivityProgressActions.markModuleQuizSynced({ userId: 'u1', levelId: 'L1' }));
  s = reduce(
    s,
    ActivityProgressActions.mergeServerLevel({
      userId: 'u1',
      response: levelSteps({ status: 'inProgress', attempts: 2, best_percentage: 70, question_count: 12 }),
      seenSyncSeq: 2,
    }),
  );
  assert.equal(s.byUser.u1.L1.serverStatus, 'inProgress');
  assert.equal(s.byUser.u1.L1.serverBestPercentage, 70);
  assert.equal(s.byUser.u1.L1.bestPercentage, 100);
});

check('lesson activities are untouched by a markLocal without a score (no bestPercentage key)', () => {
  const s = reduce(empty, ActivityProgressActions.markLocal({ userId: 'u1', activityId: 'lq1', status: 'done' }));
  assert.ok(!('bestPercentage' in s.byUser.u1.lq1));
});

check('the structure cache remembers whether the module has a quiz, and its count', () => {
  const reduceSteps = levelStepsSlice.reducer;
  const init = { byId: {}, order: [] as string[] };
  const withQuiz = reduceSteps(
    init,
    LevelStepsActions.cacheLevelSteps(levelSteps({ status: 'todo', attempts: 0, best_percentage: null, question_count: 7 })),
  );
  assert.deepEqual(withQuiz.byId.L1.levelQuiz, { questionCount: 7 });
  const removed = reduceSteps(withQuiz, LevelStepsActions.cacheLevelSteps(levelSteps(null)));
  assert.equal(removed.byId.L1.levelQuiz, null, 'a later answer without a quiz removes the row');
  const older = reduceSteps(init, LevelStepsActions.cacheLevelSteps(levelSteps(undefined)));
  assert.equal(older.byId.L1.levelQuiz, null, 'an older server: no quiz row');
});

console.log(`moduleQuiz: ${passed} checks passed`);
