/**
 * What both lesson screens show (src/screens/LessonSelection/lessonPlan.ts):
 * the order of the activities, the next one, and the words for each.
 *
 * Plain script run by `tsx` (package.json `test:kidslesson`).
 */
import assert from 'node:assert/strict';
import { lessonPlan, LessonPlanInput } from '../lessonPlan';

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

const t = (key: string, o?: Record<string, unknown>) =>
  o ? `${key}${JSON.stringify(o)}` : key;

type Status = 'done' | 'inProgress' | 'todo';
const lesson = (over: Record<string, unknown> = {}) =>
  ({
    // Out of order on purpose.
    lessonlearnings: [
      { lessonlearningid: 'l2', lessonlearningname: 'Video two', lessonlearningorder: 2 },
      { lessonlearningid: 'l1', lessonlearningname: 'វីដេអូទីមួយ', lessonlearningorder: 1, textLanguage: { lessonlearningname: 'km' } },
    ],
    lessonpractices: [{ lessonpracticeid: 'p1', lessonpracticename: 'លំហាត់', lessonpracticeorder: 1 }],
    lessonquizzes: [{ lessonquizid: 'q1', lessonquizname: 'Check', lessonquizorder: 1 }],
    ...over,
  } as any);
const plan = (
  statuses: Record<string, Status> = {},
  over: Partial<LessonPlanInput> = {},
  l = lesson(),
) =>
  lessonPlan(l, {
    t,
    statusFor: id => statuses[id] ?? 'todo',
    questionCountFor: () => undefined,
    unsyncedFor: () => false,
    ...over,
  });

check('nothing started: learnings, practices, quizzes in order; the first is next', () => {
  const p = plan();
  assert.deepEqual(p.steps.map(s => s.id), ['l1', 'l2', 'p1', 'q1']);
  assert.deepEqual(p.steps.map(s => s.isNext), [true, false, false, false]);
  assert.equal(p.next?.ctaLabel, 'cta.start');
  assert.equal(p.next?.footerLabel, 'screen.lesson.footerCtaWithIndex{"verb":"cta.start","type":"screen.lesson.stepType.learning","i":1}');
  assert.equal(p.steps[0].nameLanguage, 'km');
  assert.equal(p.steps[0].eyebrow, 'screen.lesson.stepEyebrowWithCount{"type":"screen.lesson.stepType.learning","i":1,"n":2}');
  assert.equal(p.steps[2].eyebrow, 'screen.lesson.stepType.practice');
  assert.equal(p.steps[3].statusText, 'screen.lesson.status.quizTodo');
});

check('one in progress: it is next with "Continue", and speaks the pill in place of the status', () => {
  const p = plan({ l1: 'done', l2: 'done', p1: 'inProgress' });
  assert.equal(p.next?.id, 'p1');
  assert.equal(p.next?.ctaLabel, 'cta.continue');
  assert.equal(p.next?.statusText, 'screen.lesson.status.inProgress');
  assert.equal(p.next?.footerLabel, 'screen.lesson.footerCta{"verb":"cta.continue","type":"screen.lesson.stepType.practice","i":1}');
  assert.equal(
    p.next?.spokenAs('x'),
    'screen.lesson.stepA11yLabelSingle{"type":"screen.lesson.stepType.practice","i":1,"n":1,"title":"x","status":"cta.continue"}',
  );
  assert.equal(p.steps[0].statusText, 'screen.lesson.status.learningDone');
});

check('the question count is the title of a practice and quiz once known, and left out until then', () => {
  const unknown = plan();
  assert.equal(unknown.steps[2].title, 'លំហាត់');
  assert.equal(unknown.steps[2].countText, undefined);
  const known = plan({}, { questionCountFor: () => 8 });
  assert.equal(known.steps[2].title, 'screen.lesson.practiceQuestions{"count":8}');
  assert.equal(known.steps[3].countText, 'screen.lesson.quizQuestions{"count":8}');
  assert.equal(known.steps[0].countText, undefined, 'a video has no questions');
  assert.equal(known.steps[0].title, 'វីដេអូទីមួយ');
});

check('everything done: nothing is next; a queued result says it is not sent', () => {
  const all: Record<string, Status> = { l1: 'done', l2: 'done', p1: 'done', q1: 'done' };
  const p = plan(all, { unsyncedFor: id => id === 'q1' });
  assert.equal(p.next, undefined);
  assert.ok(p.steps.every(s => !s.isNext && s.ctaLabel === undefined));
  assert.equal(p.steps[2].statusText, 'screen.lesson.status.done');
  assert.equal(p.steps[3].statusText, 'screen.lesson.status.unsynced');
  assert.equal(p.steps[3].unsynced, true);
});

check('an unsupported item first: shown with its notice, never next, not counted as a video', () => {
  const p = plan({}, {}, lesson({
    lessonlearnings: [
      { lessonlearningid: 'new', lessonlearningname: 'Pages', lessonlearningorder: 0, lessonlearningtype: 'document' },
      { lessonlearningid: 'l1', lessonlearningname: 'Video', lessonlearningorder: 1 },
    ],
  }));
  assert.equal(p.steps[0].unsupported, true);
  assert.equal(p.steps[0].statusText, 'screen.lesson.unsupportedItem');
  assert.equal(p.next?.id, 'l1');
  assert.deepEqual(p.counts, [
    'screen.lesson.metaVideos{"count":1}',
    'screen.lesson.metaPractices{"count":1}',
    'screen.lesson.metaQuizzes{"count":1}',
  ]);
});

check('two practices and two quizzes come in their own order, spoken "1 of 2"', () => {
  const p = plan({}, {}, lesson({
    lessonlearnings: [],
    lessonpractices: [
      { lessonpracticeid: 'p2', lessonpracticename: 'Second', lessonpracticeorder: 2 },
      { lessonpracticeid: 'p1', lessonpracticename: 'First', lessonpracticeorder: 1 },
    ],
    lessonquizzes: [
      { lessonquizid: 'q2', lessonquizname: 'Later', lessonquizorder: 2 },
      { lessonquizid: 'q1', lessonquizname: 'Sooner', lessonquizorder: 1 },
    ],
  }));
  assert.deepEqual(p.steps.map(s => s.id), ['p1', 'p2', 'q1', 'q2']);
  assert.deepEqual(p.steps.map(s => s.indexInType), [1, 2, 1, 2]);
  assert.equal(
    p.steps[0].spokenAs('First'),
    'screen.lesson.stepA11yLabel{"type":"screen.lesson.stepType.practice","i":1,"n":2,"title":"First","status":"cta.start"}',
  );
  assert.equal(
    p.steps[3].spokenAs('Later'),
    'screen.lesson.stepA11yLabel{"type":"screen.lesson.stepType.quiz","i":2,"n":2,"title":"Later","status":"screen.lesson.status.quizTodo"}',
  );
});

check('counts leave out zeros', () => {
  const p = plan({}, {}, lesson({ lessonlearnings: [], lessonquizzes: [] }));
  assert.deepEqual(p.counts, ['screen.lesson.metaPractices{"count":1}']);
});

console.log(`\nlessonPlan: ${passed} checks passed`);
