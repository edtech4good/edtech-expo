/**
 * Opening a lesson or a quiz as learners see it from the teacher's page of its
 * scores: the button, and each of the hardest questions.
 *
 * Plain script run by `tsx`. Exits non-zero on the first failure.
 */
import {
  assert,
  begin,
  check,
  h,
  main,
  ok,
  open,
  focused,
  module_,
  paths,
  person,
  question,
  quizAnswer,
  result,
  route,
  serve,
  serveClass,
  shell,
  standing,
  went,
} from './support/scoresWorld';

const QuizScoresScreen = require('../QuizScoresScreen').default;

const QUIZ = standing({
  lessonquizid: 'z1',
  lessonquizname: 'Check',
  tried: 4,
  results: [result('a', 50)],
  questions: Array.from({ length: 7 }, (_, i) => question(i + 1, 1, 4)),
});

function lessonPage(quizzes = [QUIZ]) {
  serveClass([module_('lv1', 1)]);
  serve(paths.lesson('ls7'), ok(quizAnswer(quizzes, [person('a', 'Asha')])));
  route.params = { lessonid: 'ls7' };
  return open(() => h(QuizScoresScreen, { kind: 'lesson' }));
}

/** The button's words and what it does when pressed. */
const button = (page: any) =>
  page.r.root.findAll((n: any) => n.props.testID === 'quiz-preview' && typeof n.props.onPress === 'function', { deep: false })[0].props;

main(async () => {
  for (const look of ['kids', 'corporate'] as const) {
    await check(`${look}: a lesson's page has a second-rank button that opens the lesson`, async () => {
      begin(look);
      const page = await lessonPage();
      assert.equal(button(page).label, 'See this lesson as learners do');
      assert.equal(button(page).variant, 'secondary');
      // The label is longer than a narrow screen's line.
      assert.equal(
        page.r.root.findAll((n: any) => typeof n.type === 'string' && n.props.style?.WebkitLineClamp !== undefined && n.children.includes(button(page).label))[0]
          ?.props.style.WebkitLineClamp,
        2,
      );
      await page.press('quiz-preview');
      assert.deepEqual(went, [{ pathname: '/teacher/preview', params: { lessonid: 'ls7' } }]);
    });
  }

  await check('the button takes the whole width on a phone and its own on a wide window', async () => {
    for (const wide of [false, true]) {
      begin();
      shell.wide = wide;
      const page = await lessonPage();
      assert.equal(button(page).fullWidth, !wide);
    }
  });

  await check('a hard question of a lesson\'s second quiz opens that quiz', async () => {
    begin();
    const second = standing({ lessonquizid: 'z2', lessonquizname: 'Second', tried: 4, results: [result('a', 50)], questions: [question(3, 1, 4)] });
    const page = await lessonPage([QUIZ, second]);
    await page.press('quiz-choice-z2');
    await page.press('quiz-question-3');
    assert.deepEqual(went, [
      {
        pathname: '/teacher/preview/quiz',
        params: { lessonid: 'ls7', lessonquizid: 'z2', name: 'Second', start: question(3, 1, 4).question.questionid },
      },
    ]);
  });

  await check('a lesson without a quiz can be opened too', async () => {
    begin();
    const page = await lessonPage([]);
    assert.equal(button(page).label, 'See this lesson as learners do');
  });

  await check('a module\'s page opens its quiz', async () => {
    begin();
    serveClass([module_('lv1', 1)]);
    serve(
      paths.moduleQuiz('lv1'),
      ok(quizAnswer([standing({ lessonquizid: null, lessonquizname: null, tried: 4, results: [result('a', 50)], questions: [question(3, 1, 4)] })], [person('a', 'Asha')], { lesson: null })),
    );
    route.params = { levelid: 'lv1' };
    const page = await open(() => h(QuizScoresScreen, { kind: 'module' }));
    assert.equal(button(page).label, 'See this quiz as learners do');
    await page.press('quiz-preview');
    await page.press('quiz-question-3');
    assert.deepEqual(went, [
      { pathname: '/teacher/preview/quiz', params: { kind: 'level', levelid: 'lv1' } },
      { pathname: '/teacher/preview/quiz', params: { kind: 'level', levelid: 'lv1', start: question(3, 1, 4).question.questionid } },
    ]);
  });

  await check('a hard question is a button that says what it does and opens the quiz there', async () => {
    begin();
    const page = await lessonPage();
    const row = page.r.root.findAll((n: any) => n.props.testID === 'quiz-question-2' && typeof n.props.onPress === 'function', { deep: false })[0];
    assert.equal(row.props.hint, 'Opens this question as learners see it');
    const control = page.host('quiz-question-2');
    assert.equal(control.props.role, 'button');
    assert.equal(control.props['aria-label'], 'Question 2, Heading 2, 1 of 4 right');
    assert.equal(page.r.root.findAll((n: any) => n.props.testID === 'quiz-question-2' && n.props.accessibilityHint === 'Opens this question as learners see it').length > 0, true);
    await page.press('quiz-question-2');
    assert.deepEqual(went, [
      {
        pathname: '/teacher/preview/quiz',
        params: { lessonid: 'ls7', lessonquizid: 'z1', name: 'Check', start: question(2, 1, 4).question.questionid },
      },
    ]);
  });

  await check('after "Show all" the focus is on the first new row, itself a button', async () => {
    begin();
    const page = await lessonPage();
    await page.press('quiz-questions-all');
    assert.equal(focused.length, 1);
    assert.equal(focused[0]['data-testid'], 'quiz-question-6');
  });
});
