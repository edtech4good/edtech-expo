/**
 * The page of one lesson's quizzes, or of a module's own quiz: the order of the
 * learners, the choices above them, the hardest questions, and its states, in
 * both designs and in Khmer.
 */
import {
  act,
  state,
  TeacherChoiceActions,
  store,
  C2,
  C1,
  navigated,
  shell,
  assert,
  begin,
  check,
  h,
  main,
  ok,
  open,
  focused,
  paths,
  person,
  people,
  question,
  quizAnswer,
  result,
  route,
  serve,
  server,
  serveClass,
  standing,
  titles,
  went,
  module_,
  answers,
} from './support/scoresWorld';
import React from 'react';

const QuizScoresScreen = require('../QuizScoresScreen').default;
const { missedQuestions, questionWords } = require('../scores/scoresLogic');

const lessonPage = () => open(() => h(QuizScoresScreen, { kind: 'lesson' }));

const LEARNERS = [
  person('a', 'Asha'),
  person('b', 'Boran'),
  person('c', ''),
  person('d', 'ដារា'),
  person('e', 'Eng'),
  person('f', 'Fon'),
];
// a and e have the same best; c and f have not tried.
const RESULTS = [
  result('e', 90, true, 1),
  result('b', 79.6, false, 3),
  result('a', 90, true, 2),
  result('d', 100),
];
const QUIZ = standing({
  lessonquizid: 'q1',
  lessonquizname: 'First',
  tried: 4,
  passed: 3,
  average: 89.9,
  results: RESULTS,
  questions: [question(4, 1, 4), question(2, 3, 4), question(1, 4, 4)],
});

function serveLesson(quizzes = [QUIZ], lesson = 'ls7', over = {}) {
  serveClass([module_('lv1', 1)]);
  serve(paths.lesson(lesson), ok(quizAnswer(quizzes, LEARNERS, over)));
  route.params = { lessonid: lesson };
}

const ORDER = ['d', 'a', 'e', 'b', 'c', 'f'].map(id => `quiz-learner-${id}`);

main(async () => {
  for (const look of ['kids', 'corporate'] as const) {
    await check(`${look}: heading, line and header title`, async () => {
      begin(look);
      serveLesson();
      const p = await lessonPage();
      assert.ok(p.texts().includes('Adding to ten'));
      assert.ok(p.texts().includes('Class 1A · 3 of 6 passed · average 90%'));
      assert.equal(titles.at(-1), 'Lesson 7');
    });

    await check(`${look}: best first, equal ones in the server's order, not tried last`, async () => {
      begin(look);
      serveLesson();
      const p = await lessonPage();
      assert.deepEqual(p.ids('quiz-learner-'), ORDER);
      assert.equal(p.label('quiz-learner-a'), 'Asha, 2 tries, 90%, Passed');
      assert.equal(p.label('quiz-learner-e'), 'Eng, 1 try, 90%, Passed');
      // Not passed never reads as the pass mark.
      assert.equal(p.label('quiz-learner-b'), 'Boran, 3 tries, 79%, Not yet');
      // No first name: the username; not tried: no percent.
      assert.equal(p.label('quiz-learner-c'), 'c.k, No result, Not tried');
    });

    await check(`${look}: each choice with its number shows those learners; one is checked`, async () => {
      begin(look);
      serveLesson();
      const p = await lessonPage();
      const chips = () => ['all', 'passed', 'notYet', 'notTried'].map(id => p.label(`quiz-filter-${id}`));
      assert.deepEqual(chips(), ['All 6', 'Passed 3', 'Not yet 1', 'Not tried 2']);
      for (const [id, ids] of [
        ['passed', ['d', 'a', 'e']],
        ['notYet', ['b']],
        ['notTried', ['c', 'f']],
        ['all', ['d', 'a', 'e', 'b', 'c', 'f']],
      ] as const) {
        await p.press(`quiz-filter-${id}`);
        assert.deepEqual(p.ids('quiz-learner-'), ids.map(x => `quiz-learner-${x}`), id);
        assert.equal(p.host(`quiz-filter-${id}`).props['aria-checked'], true);
      }
    });

    await check(`${look}: a learner's row opens that learner`, async () => {
      begin(look);
      serveLesson();
      const p = await lessonPage();
      await p.press('quiz-learner-b');
      assert.deepEqual(went, ['/teacher/learners/b']);
    });
  }

  await check('what the rows show: percent, tries, tag; a question its own count', async () => {
    begin();
    serveClass([module_('lv1', 1)]);
    const asked = question(7, 1, 3);
    serve(paths.lesson('ls7'), ok(quizAnswer([standing({ tried: 4, passed: 3, average: 80, results: RESULTS, questions: [asked] })], LEARNERS)));
    route.params = { lessonid: 'ls7' };
    const p = await lessonPage();
    const shows = (testID: string, ...words: string[]) => {
      const texts = p.textsIn(testID);
      for (const word of words) assert.ok(texts.includes(word), `${testID} ${word}: ${texts.join(' | ')}`);
    };
    // Not passed never shows the pass mark.
    shows('quiz-learner-b', 'Boran', '3 tries', '79%', 'Not yet');
    shows('quiz-learner-d', 'ដារា', '1 try', '100%', 'Passed');
    shows('quiz-learner-c', 'c.k', 'No result', 'Not tried');
    assert.ok(!p.textsIn('quiz-learner-c').some(text => text.endsWith('%')));
    // The question's own count, not the quiz's four tries.
    shows('quiz-question-7', 'Question 7', '1 of 3 right', 'Heading 7?');
  });

  await check('a long name is never wider than its place, so it breaks', async () => {
    begin();
    serveLesson();
    const p = await lessonPage();
    assert.equal(p.style('Asha').maxWidth, '100%');
    assert.equal(parseFloat(String(p.style('Asha').flexShrink)), 1);
  });

  await check('99.6 is not every question right', async () => {
    const { hardestQuestions } = require('../scores/scoresLogic');
    const quizOf = (best: number) => ({
      tried: 1,
      questions: [question(1, 1, 1)],
      results: [result('a', best, true)],
    });
    assert.deepEqual(hardestQuestions(quizOf(100)), []);
    assert.equal(hardestQuestions(quizOf(99.6)), null);
  });

  await check('a Khmer first name on an English page is set in Khmer type, and the name is semi-bold', async () => {
    begin();
    serveLesson();
    const p = await lessonPage();
    assert.equal(p.style('ដារា').fontFamily, 'font-semi-body-km');
    assert.equal(p.style('Asha').fontFamily, 'font-semi-body-');
  });

  await check('rows of learners have no arrow', async () => {
    begin();
    serveLesson();
    const p = await lessonPage();
    assert.equal(p.host('quiz-learner-a').findAll(n => n.props.name === 'chevron-right').length, 0);
  });

  await check('a result of 0% comes before those who have not tried', async () => {
    begin();
    serveLesson([standing({ tried: 1, results: [result('f', 0, false)] })]);
    const p = await lessonPage();
    assert.equal(p.ids('quiz-learner-')[0], 'quiz-learner-f');
  });

  await check('a question is cut after two lines, and the name of the lesson is a heading', async () => {
    begin();
    serveLesson();
    const p = await lessonPage();
    assert.equal(String(p.style('Heading 4?').WebkitLineClamp), '2');
    assert.ok(p.all(x => x.role === 'heading').length > 0);
    assert.ok(
      p.all(x => x.role === 'heading').some(n => n.children.includes('Adding to ten')),
      'the lesson is a heading',
    );
  });

  await check('a phone meets each question once, the first new one too, and that takes the focus', async () => {
    begin();
    state.os = 'android';
    const many = Array.from({ length: 7 }, (_, i) => question(i + 1, 1, 4));
    serveLesson([standing({ tried: 4, results: RESULTS, questions: many })]);
    const p = await lessonPage();
    await p.press('quiz-questions-all');
    // What a screen reader stops on: one button for each question, under nothing hidden.
    const met = p.r.root
      .findAll(n => typeof n.type === 'string' && n.props.role === 'button' && /^Question \d/.test(String(n.props['aria-label'])))
      .filter(node => {
        for (let up = node.parent; up; up = up.parent) {
          if (up.props.accessibilityElementsHidden) return false;
        }
        return true;
      })
      .map(node => String(node.props['aria-label']).split(',')[0]);
    assert.deepEqual(met, many.map((_, i) => `Question ${i + 1}`));
    assert.equal(focused.length, 1);
    assert.equal(focused[0]['data-testid'], 'quiz-question-6');
  });

  await check('exactly five questions: all shown, no "Show all"', async () => {
    begin();
    const five = Array.from({ length: 5 }, (_, i) => question(i + 1, 1, 4));
    serveLesson([standing({ tried: 4, results: RESULTS, questions: five })]);
    const p = await lessonPage();
    assert.equal(p.ids('quiz-question-').length, 5);
    assert.equal(p.has('quiz-questions-all'), false);
  });

  await check('a wide window has the learners beside the questions, a phone under each other', async () => {
    for (const wide of [true, false]) {
      begin();
      serveLesson();
      shell.wide = wide;
      const p = await lessonPage();
      let parent = p.host('quiz-learners').parent!;
      while (typeof parent.type !== 'string') parent = parent.parent!;
      const around = Object.assign({}, ...[parent.props.style].flat(9).filter(Boolean));
      assert.equal(around.flexDirection === 'row', wide);
      assert.equal(parent.findAll(n => n.props['data-testid'] === 'quiz-questions').length, 1);
    }
  });

  await check('another class starts anew, also when its answer is already kept', async () => {
    begin();
    const many = Array.from({ length: 7 }, (_, i) => question(i + 1, 1, 4));
    const same = [standing({ tried: 4, results: RESULTS, questions: many })];
    serveLesson(same);
    serveClass([module_('lv1', 1)], C2);
    serve(paths.lesson('ls7', C2), ok(quizAnswer(same, LEARNERS)));
    const p = await lessonPage();
    const choose = async (id: string) => {
      await act(async () => {
        store.dispatch(TeacherChoiceActions.chooseClass(id));
      });
      await p.rerender();
    };
    await choose(C2);
    await p.press('quiz-filter-passed');
    await p.press('quiz-questions-all');
    await choose(C1);
    assert.equal(p.host('quiz-filter-all').props['aria-checked'], true);
    assert.equal(p.ids('quiz-question-').length, 5);
  });

  await check('Back on a page that cannot be shown goes where the teacher came from', async () => {
    begin();
    serveLesson();
    serve(paths.lesson('ls7'), { status: 404, body: { error: true } });
    navigated.pages = 2;
    const p = await lessonPage();
    await p.press('teacher-unavailable-back');
    assert.deepEqual(went, ['back']);
  });

  await check('no classes: said on a quiz page too', async () => {
    begin();
    serve(paths.classes, ok(answers.classes([])));
    route.params = { lessonid: 'ls7' };
    const p = await lessonPage();
    assert.ok(p.texts().includes('There are no classes yet. An admin adds them.'));
  });

  await check('two learners with one first name are told apart, seen and spoken, whatever is filtered', async () => {
    begin();
    serveClass([module_('lv1', 1)]);
    const two = [person('s1', 'Sokha'), person('s2', ' sokha '), person('s3', 'Vanna')];
    serve(paths.lesson('ls7'), ok(quizAnswer([standing({ tried: 1, passed: 1, results: [result('s1', 90)] })], two)));
    route.params = { lessonid: 'ls7' };
    const p = await lessonPage();
    assert.equal(p.label('quiz-learner-s1'), 'Sokha, s1.k, 1 try, 90%, Passed');
    assert.ok(p.textsIn('quiz-learner-s1').includes('s1.k'));
    assert.equal(p.label('quiz-learner-s3'), 'Vanna, No result, Not tried');
    assert.ok(!p.textsIn('quiz-learner-s3').includes('s3.k'));
    // The other of the two is filtered away; the name stays told apart.
    await p.press('quiz-filter-passed');
    assert.ok(p.textsIn('quiz-learner-s1').includes('s1.k'));
  });

  await check('a choice with nobody says so', async () => {
    begin();
    serveLesson([standing({ tried: 1, passed: 1, results: [result('a', 90)] })]);
    const p = await lessonPage();
    await p.press('quiz-filter-notYet');
    assert.equal(p.label('quiz-filter-notYet'), 'Not yet 0');
    assert.ok(p.textsIn('quiz-learners').includes('No learners here'));
    assert.deepEqual(p.ids('quiz-learner-').length, 0);
  });

  await check('two quizzes: the first is chosen; another has its own numbers and starts at All', async () => {
    begin();
    const second = standing({
      lessonquizid: 'q2',
      lessonquizname: 'Second',
      tried: 1,
      passed: 0,
      average: 50,
      results: [result('f', 50, false)],
      questions: [question(9, 0, 1)],
    });
    serveLesson([QUIZ, second]);
    const p = await lessonPage();
    assert.equal(p.host('quiz-choice-q1').props['aria-checked'], true);
    assert.equal(p.host('quiz-choice-q2').props['aria-checked'], false);
    await p.press('quiz-filter-passed');
    await p.press('quiz-choice-q2');
    assert.equal(p.label('quiz-filter-all'), 'All 6');
    assert.equal(p.host('quiz-filter-all').props['aria-checked'], true);
    assert.ok(p.texts().includes('Class 1A · 0 of 6 passed · average 50%'));
    assert.equal(p.ids('quiz-learner-')[0], 'quiz-learner-f');
    assert.deepEqual(p.ids('quiz-question-').length, 1);
    assert.ok(p.has('quiz-question-9'));
  });

  await check('choosing a quiz keeps the chips it was chosen with, so the focus stays', async () => {
    begin();
    const many = Array.from({ length: 7 }, (_, i) => question(i + 1, 1, 4));
    const of = (id: string) => standing({ lessonquizid: id, lessonquizname: id, tried: 4, results: RESULTS, questions: many });
    serveLesson([of('q1'), of('q2')]);
    const p = await lessonPage();
    // The node behind a host element stays while it is only drawn again.
    const node = () => (p.host('quiz-choice-q2') as any)._fiber.stateNode;
    const before = node();
    await p.press('quiz-filter-passed');
    await p.press('quiz-questions-all');
    await p.press('quiz-choice-q2');
    assert.ok(node() === before, 'the chip was built again');
    assert.equal(p.host('quiz-filter-all').props['aria-checked'], true);
    assert.equal(p.ids('quiz-question-').length, 5);
    // And the first quiz, chosen again, starts anew too.
    await p.press('quiz-choice-q1');
    assert.equal(p.host('quiz-filter-all').props['aria-checked'], true);
    assert.equal(p.ids('quiz-question-').length, 5);
  });

  await check('a quiz that took the place of the chosen one starts at All', async () => {
    begin();
    serveLesson();
    const p = await lessonPage();
    await p.press('quiz-filter-passed');
    serveLesson([standing({ lessonquizid: 'q9', tried: 4, passed: 3, results: RESULTS })]);
    await p.press('teacher-refresh');
    assert.equal(p.host('quiz-filter-all').props['aria-checked'], true);
    assert.equal(p.ids('quiz-learner-').length, 6);
  });

  await check('one quiz: no choice of quizzes', async () => {
    begin();
    serveLesson();
    const p = await lessonPage();
    assert.equal(p.has('quiz-choice'), false);
  });

  await check("the module's own quiz: the module's name and its chip as title", async () => {
    begin();
    serveClass([module_('lv1', 1)]);
    serve(
      paths.moduleQuiz('lv1'),
      ok(quizAnswer([standing({ lessonquizid: null, lessonquizname: null, tried: 1, passed: 1, average: 100, results: [result('a', 100)] })], LEARNERS, { lesson: null })),
    );
    route.params = { levelid: 'lv1' };
    const p = await open(() => h(QuizScoresScreen, { kind: 'module' }));
    assert.ok(server.requests.includes(paths.moduleQuiz('lv1')));
    assert.ok(p.texts().includes('Adding'));
    assert.ok(p.texts().includes('Class 1A · 1 of 6 passed · average 100%'));
    assert.equal(titles.at(-1), 'Module quiz');
    assert.equal(p.has('quiz-choice'), false);
    assert.ok(p.has('quiz-learner-a'));
  });

  await check('questions: only those somebody got wrong, in the server\'s order, as one sentence each', async () => {
    begin();
    serveLesson();
    const p = await lessonPage();
    assert.deepEqual(p.ids('quiz-question-'), ['quiz-question-4', 'quiz-question-2']);
    assert.equal(p.host('quiz-question-4').props['aria-label'], 'Question 4, Heading 4, 1 of 4 right');
    assert.ok(p.texts().includes('Heading 4?'));
    assert.ok(p.texts().includes("From each learner's latest try"));
    assert.equal(p.has('quiz-questions-all'), false);
    // Buttons, that open the question.
    assert.equal(p.all(x => String(x['data-testid']).startsWith('quiz-question-') && x.role === 'button').length, 2);
  });

  await check('questions: five, then "Show all 7"', async () => {
    begin();
    const many = Array.from({ length: 7 }, (_, i) => question(i + 1, 1, 4));
    serveLesson([standing({ tried: 4, results: [result('a', 50)], questions: many })]);
    const p = await lessonPage();
    assert.equal(p.ids('quiz-question-').length, 5);
    assert.ok(p.textsIn('quiz-questions-all').includes('Show all 7'));
    assert.equal(focused.length, 0);
    await p.press('quiz-questions-all');
    assert.equal(p.ids('quiz-question-').length, 7);
    // The focus goes to the first row that was not there, which can take it.
    assert.equal(focused.length, 1);
    assert.equal(focused[0]['data-testid'], 'quiz-question-6');
    assert.equal(focused[0].tabIndex, 0);
    assert.ok(p.textsIn('quiz-question-6').includes('Question 6'));
    assert.equal(p.has('quiz-questions-all'), false);
  });

  await check('questions: everybody right says so; nobody tried has no such part', async () => {
    begin();
    serveLesson([standing({ tried: 2, passed: 2, average: 100, results: [result('a', 100)], questions: [question(1, 2, 2)] })]);
    const p = await lessonPage();
    assert.ok(p.textsIn('quiz-questions').includes('Everybody who tried got every question right.'));
    assert.equal(p.ids('quiz-question-').filter(id => id !== 'quiz-questions').length, 0);

    begin();
    serveLesson([standing({ questions: [question(1, 0, 0)] })]);
    const q = await lessonPage();
    assert.equal(q.has('quiz-questions'), false);
    assert.ok(q.texts().includes('Class 1A · 0 of 6 passed'));
    assert.equal(q.label('quiz-filter-notTried'), 'Not tried 6');
  });

  await check('"everybody right" only when it is true; else no such part', async () => {
    const right = [question(1, 2, 2), question(2, 2, 2)];
    const best = [result('a', 100), result('b', 100)];
    for (const [why, over] of [
      ['a best under 100', { results: [result('a', 100), result('b', 80)], questions: right }],
      ['no answers counted', { results: best, questions: [question(1, 0, 0)] }],
      ['fewer answers than tries', { results: best, questions: [question(1, 2, 2), question(2, 1, 1)] }],
      ['no questions', { results: best, questions: [] }],
    ] as const) {
      begin();
      serveLesson([standing({ tried: 2, passed: 2, ...(over as object) })]);
      const p = await lessonPage();
      assert.equal(p.has('quiz-questions'), false, why);
      assert.ok(!p.texts().includes('Hardest questions'), why);
      assert.ok(p.has('quiz-learner-a'), why);
    }
  });

  await check('of every kind with blanks the sentence is shown, not the heading', () => {
    for (const templatetypeid of [8, 21, 23]) {
      const asked = question(1, 0, 1, { templatetypeid, questiontext: 'Two is -----' }).question;
      assert.equal(questionWords(asked, 'en').text, 'Two is _____', String(templatetypeid));
    }
  });

  await check('a sentence with blanks: shown with short lines, spoken as pauses, never translated', async () => {
    for (const language of ['en', 'km'] as const) {
      begin('corporate', language);
      const blank = question(3, 1, 4, {
        templatetypeid: 8,
        questiontext: '2 + ----- = -----',
        questionheading: { headingtext: 'Fill in the missing part' },
        translations: { km: { headingtext: 'បំពេញ', questiontext: 'មិនត្រូវបង្ហាញ' } },
      });
      serveLesson([standing({ tried: 4, results: [result('a', 50)], questions: [blank] })]);
      const p = await lessonPage();
      assert.ok(p.texts().includes('2 + _____ = _____'), language);
      const said = String(p.host('quiz-question-3').props['aria-label']);
      assert.ok(said.includes(', 2 +, =, '), said);
      assert.ok(!said.includes(', 2 + _'), said);
    }
  });

  await check('the question is its heading, translated; then the other text; then only its number', () => {
    const translated = question(1, 0, 1, {
      translations: { km: { headingtext: 'សំណួរ', questiontext: 'ផ្សេង' } },
    }).question;
    assert.equal(questionWords(translated, 'km').text, 'សំណួរ');
    assert.equal(questionWords(translated, 'km').language, 'km');
    assert.equal(questionWords(translated, 'en').text, 'Heading 1?');
    const headless = question(1, 0, 1, { questionheading: { headingtext: ' ' } }).question;
    assert.equal(questionWords(headless, 'en').text, 'Stem 1?');
    const blankless = question(1, 0, 1, { templatetypeid: 8, questiontext: '' }).question;
    assert.equal(questionWords(blankless, 'en').text, 'Heading 1?');
    const empty = question(1, 0, 1, { questiontext: '', questionheading: { headingtext: '' } }).question;
    assert.equal(questionWords(empty, 'en'), null);
    assert.deepEqual(missedQuestions([question(1, 0, 0), question(2, 0, 1)]).map((q: any) => q.number), [2]);
  });

  await check('from one lesson to another everything starts anew, also before the answer', async () => {
    begin();
    serveLesson();
    const many = Array.from({ length: 7 }, (_, i) => question(i + 1, 1, 4));
    serveLesson([standing({ tried: 4, results: RESULTS, questions: many })]);
    serve(paths.lesson('ls8'), ok(quizAnswer([standing({ lessonquizid: 'q1', tried: 4, results: RESULTS, questions: many })], LEARNERS, { lesson: { lessonid: 'ls8', lessonname: 'Another', lessonorder: 8 } })));
    const p = await lessonPage();
    await p.press('quiz-filter-passed');
    await p.press('quiz-questions-all');
    server.hold = true;
    route.params = { lessonid: 'ls8' };
    await p.rerender();
    assert.ok(p.has('teacher-loading'));
    assert.ok(!p.texts().includes('Adding to ten'));
    assert.equal(titles.at(-1), 'Scores');
    server.hold = false;
    await act(async () => {
      server.held.splice(0).forEach(go => go());
    });
    await p.rerender();
    assert.ok(p.texts().includes('Another'));
    assert.equal(titles.at(-1), 'Lesson 8');
    assert.equal(p.host('quiz-filter-all').props['aria-checked'], true);
    assert.equal(p.ids('quiz-question-').length, 5);
  });

  await check('the header has the name of the lesson shown before anything is painted', async () => {
    begin();
    serveLesson();
    serve(paths.lesson('ls8'), ok(quizAnswer([QUIZ], LEARNERS, { lesson: { lessonid: 'ls8', lessonname: 'Another', lessonorder: 8 } })));
    // Beside the page: its layout effect runs after the page's, and before any
    // effect that waits for the paint.
    const atLayout: Array<string | undefined> = [];
    const Probe = () => {
      React.useLayoutEffect(() => {
        atLayout.push(titles.at(-1));
      });
      return null;
    };
    const p = await open(() =>
      h(React.Fragment, null, h(QuizScoresScreen, { kind: 'lesson' }), h(Probe)),
    );
    route.params = { lessonid: 'ls8' };
    await p.rerender();
    route.params = { lessonid: 'ls7' };
    atLayout.length = 0;
    await p.rerender();
    assert.ok(p.texts().includes('Adding to ten'));
    assert.equal(atLayout[0], 'Lesson 7');
  });

  await check('a lesson already kept, shown at once, also starts anew', async () => {
    begin();
    const many = Array.from({ length: 7 }, (_, i) => question(i + 1, 1, 4));
    const same = [standing({ tried: 4, results: RESULTS, questions: many })];
    serveLesson(same);
    serve(paths.lesson('ls8'), ok(quizAnswer(same, LEARNERS)));
    const p = await lessonPage();
    route.params = { lessonid: 'ls8' };
    await p.rerender();
    await p.press('quiz-filter-passed');
    await p.press('quiz-questions-all');
    // Back to the first: nothing to wait for, so no loading in between.
    route.params = { lessonid: 'ls7' };
    await p.rerender();
    assert.equal(p.host('quiz-filter-all').props['aria-checked'], true);
    assert.equal(p.ids('quiz-question-').length, 5);
  });

  await check('a Khmer question that is cut at two lines has room under it for low signs', async () => {
    begin();
    const khmer = question(1, 1, 4, { questionheading: { headingtext: 'តើប៉ុន្មាន?' } });
    serveLesson([standing({ tried: 4, results: RESULTS, questions: [khmer, question(2, 1, 4)] })]);
    const p = await lessonPage();
    const cut = p.style('តើប៉ុន្មាន?');
    assert.ok(parseFloat(String(cut.paddingBottom)) > 0, JSON.stringify(cut));
    assert.equal(parseFloat(String(cut.marginBottom)), -parseFloat(String(cut.paddingBottom)));
    assert.ok(!p.style('Heading 2?').paddingBottom);
  });

  await check("a quiz's name in the other script is set in that script's font", async () => {
    begin();
    serveLesson([QUIZ, standing({ lessonquizid: 'q2', lessonquizname: 'សំណួរទីពីរ' })]);
    const p = await lessonPage();
    const style = (name: string) =>
      JSON.stringify(p.all(x => x.style !== undefined).find(n => n.children[0] === name)!.props.style);
    assert.match(style('សំណួរទីពីរ'), /font-semi-body-km/);
    assert.doesNotMatch(style('First'), /-km"/);
  });

  await check('a lesson that is gone: said, with Back and nothing to retry', async () => {
    begin();
    serveLesson();
    serve(paths.lesson('ls7'), { status: 404, body: { error: true } });
    const p = await lessonPage();
    assert.ok(p.has('teacher-unavailable'));
    assert.equal(p.has('teacher-unavailable-retry'), false);
    await p.press('teacher-unavailable-back');
    assert.deepEqual(went, ['/teacher/scores']);
  });

  await check('loading; no connection with nothing kept: Retry and Back', async () => {
    begin();
    serveLesson();
    server.hold = true;
    const p = await lessonPage();
    assert.ok(p.has('teacher-loading'));

    begin();
    serveLesson();
    serve(paths.lesson('ls7'), { network: true });
    const q = await lessonPage();
    assert.ok(q.has('teacher-unavailable-retry'));
    assert.ok(q.has('teacher-unavailable-back'));
  });

  await check('a kept answer stays under the note when asking again fails', async () => {
    begin();
    serveLesson();
    const p = await lessonPage();
    serve(paths.lesson('ls7'), { status: 500 });
    await p.press('teacher-refresh');
    assert.ok(p.has('teacher-saved-note'));
    assert.deepEqual(p.ids('quiz-learner-'), ORDER);
  });

  await check('a lesson without a quiz says so', async () => {
    begin();
    serveLesson([]);
    const p = await lessonPage();
    assert.ok(p.texts().includes('No quiz in this lesson'));
    assert.equal(p.has('quiz-filter-all'), false);
  });

  await check('the preview button stands as far off without a quiz as with one', async () => {
    /** The gap of the nearest box around the button that has one. */
    const above = (p: Awaited<ReturnType<typeof lessonPage>>) => {
      let at = p.r.root.findAll(n => n.props.testID === 'quiz-preview' && typeof n.props.onPress === 'function', { deep: false })[0].parent;
      while (at) {
        const style = Object.assign({}, ...[at.props.style].flat(9).filter(Boolean));
        if (typeof at.type === 'string' && style.gap !== undefined) return parseFloat(String(style.gap));
        at = at.parent;
      }
      return undefined;
    };
    for (const [wide, gap] of [[false, 14], [true, 18]] as const) {
      for (const quizzes of [[], [standing()]]) {
        begin();
        shell.wide = wide;
        serveLesson(quizzes);
        assert.equal(above(await lessonPage()), gap, `${wide ? 'wide' : 'phone'}, ${quizzes.length} quizzes`);
      }
    }
  });

  await check('Khmer: the app\'s own words, and names and questions in their translation', async () => {
    begin('kids', 'km');
    const asked = question(4, 1, 4, { translations: { km: { headingtext: 'តើប៉ុន្មាន?' } } });
    serveLesson([standing({ tried: 4, passed: 3, average: 80, results: RESULTS, questions: [asked] })], 'ls7', {
      lesson: { lessonid: 'ls7', lessonname: 'Adding to ten', lessonorder: 7, translations: { km: { lessonname: 'បូកដល់ដប់' } } },
    });
    const p = await lessonPage();
    assert.ok(p.texts().includes('បូកដល់ដប់'));
    assert.equal(titles.at(-1), 'មេរៀនទី 7');
    assert.equal(p.label('quiz-filter-all'), 'ទាំងអស់ 6');
    assert.ok(p.texts().includes('តើប៉ុន្មាន?'));
    assert.equal(p.label('quiz-learner-d'), 'ដារា, បានធ្វើ 1 ដង, 100%, បានជាប់');
  });
});
