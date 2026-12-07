/**
 * The module (level) quiz's data rules: the question rows are read out of
 * the level answer in the author's order (`levelquizquestionorder`), the
 * learner's language is laid over them as over a lesson quiz's, and an
 * answered question becomes the item the server's result route takes.
 *
 * Plain script run by `tsx` (package.json `test:modulequiz`). Exits non-zero
 * on the first failed check.
 */
import assert from 'node:assert/strict';
import { levelQuizRowsFromResponse, toLevelQuizQuestionResult } from '../LevelQuiz';
import { overlayQuestionRows } from '../Content';
import { choiceQuestion, CHOICE_KM, KM } from './contentFixtures';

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

const row = (n: number, order: number, question: unknown = choiceQuestion()) => ({
  levelid: 'lv1',
  levelquizquestionid: `lqq${n}`,
  levelquizquestionorder: order,
  levelquizquestionstatus: true,
  questionid: `q${n}`,
  question,
});
const answer = (rows: unknown[]) => ({ data: { levelid: 'lv1', levelquizquestions: rows } });

check('rows come back sorted by levelquizquestionorder, whatever order the server sent', () => {
  const rows = levelQuizRowsFromResponse(answer([row(3, 30), row(1, 10), row(2, 20)]));
  assert.deepEqual(rows.map(r => r.levelquizquestionid), ['lqq1', 'lqq2', 'lqq3']);
});

check('the lesson quiz field name does not decide the order', () => {
  // A row that also carries the lesson quiz's order field is still ordered by the level field.
  const stray = { ...row(1, 5), lessonquizquestionorder: 1 } as any;
  const rows = levelQuizRowsFromResponse(answer([row(2, 20), stray, row(3, 10)]));
  assert.deepEqual(rows.map(r => r.levelquizquestionid), ['lqq1', 'lqq3', 'lqq2']);
});

check('no rows: a missing, empty or failed answer gives an empty list', () => {
  assert.deepEqual(levelQuizRowsFromResponse(undefined), []);
  assert.deepEqual(levelQuizRowsFromResponse(null), []);
  assert.deepEqual(levelQuizRowsFromResponse({}), []);
  assert.deepEqual(levelQuizRowsFromResponse(answer([])), []);
});

check('the learner language is overlaid on the module quiz questions as on a lesson quiz', () => {
  const rows = levelQuizRowsFromResponse(answer([row(1, 1, choiceQuestion(1, CHOICE_KM))]));
  const overlaid: any[] = overlayQuestionRows(rows, 'km');
  assert.notEqual(overlaid[0].question, rows[0].question, 'a translated question is replaced');
  assert.equal(overlaid[0].question.questionobject.questionheading.headingtext, CHOICE_KM.headingtext);
  assert.equal(overlaid[0].levelquizquestionid, 'lqq1', 'the row keeps its ids');
  const same: any[] = overlayQuestionRows(rows, 'en');
  assert.equal(same[0].question.questionobject.questionheading.headingtext, 'Larger');
});

check('result item: the fields the server route takes, with the level id', () => {
  const r = row(7, 1) as any;
  assert.deepEqual(toLevelQuizQuestionResult(true, r), {
    iscorrect: true,
    levelid: 'lv1',
    levelquizquestionid: 'lqq7',
    questionid: 'q7',
  });
  const item: any = toLevelQuizQuestionResult(false, r, { v: 1, type: 'choice', selected: ['a'] });
  assert.equal(item.iscorrect, false);
  assert.deepEqual(item.answer, { v: 1, type: 'choice', selected: ['a'] });
  assert.ok(!('lessonquizid' in item) && !('lessonquizquestionid' in item), 'no lesson quiz fields');
});

check('result item: answer is left out when the renderer gave none, kept as null when null', () => {
  const r = row(1, 1) as any;
  assert.ok(!('answer' in toLevelQuizQuestionResult(true, r)));
  assert.ok('answer' in toLevelQuizQuestionResult(true, r, null));
  assert.equal((toLevelQuizQuestionResult(true, r, null) as any).answer, null);
});

check('Khmer ids and text pass through untouched', () => {
  const id = KM(11);
  const r = { ...row(1, 1), levelid: id, levelquizquestionid: KM(12), questionid: KM(13) } as any;
  const item = toLevelQuizQuestionResult(true, r);
  assert.equal(item.levelid, id);
  assert.equal(item.levelquizquestionid, KM(12));
  assert.equal(item.questionid, KM(13));
});

console.log(`levelQuiz: ${passed} checks passed`);
