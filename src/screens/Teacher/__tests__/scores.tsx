/**
 * The Scores page: which module it shows, what each row says and opens, and its
 * states, in both designs and in Khmer.
 */
import {
  act,
  assert,
  begin,
  C2,
  check,
  h,
  lesson,
  main,
  module_,
  moduleAnswer,
  ok,
  open,
  paths,
  people,
  quiz,
  serve,
  serveClass,
  server,
  shell,
  store,
  TeacherChoiceActions,
  went,
  answers,
} from './support/scoresWorld';

const ScoresScreen = require('../ScoresScreen').default;
const page = () => open(() => h(ScoresScreen));

const MODULES = [module_('lv1', 3, 'Counting'), module_('lv2', 10, 'Adding'), module_('lv3', 5, 'Taking away')];
const LESSONS = [
  lesson(2, 'Two quizzes', [quiz('a', { passed: 15, average: 79 }), quiz('b', { passed: 3, average: 40, hard: true })]),
  lesson(1, 'Everybody passed', [quiz('c', { tried: 24, passed: 24, average: 99.6 })]),
  lesson(3, 'Nobody yet', [quiz('d', { tried: 0, passed: 0, average: null })]),
  lesson(4, 'Without a quiz', []),
];
const LEVELQUIZ = { tried: 7, passed: 7, average: 97.62, hard: false, results: [] };

function serveAll(levelquiz: typeof LEVELQUIZ | null = LEVELQUIZ) {
  serveClass(MODULES);
  serve(paths.module('lv2'), ok(moduleAnswer(LESSONS, { levelquiz })));
}

main(async () => {
  for (const look of ['kids', 'corporate'] as const) {
    await check(`${look}: it shows the module most learners are at, its lessons by number, its quiz last`, async () => {
      begin(look);
      serveAll();
      const p = await page();
      assert.ok(p.texts().includes('Adding'));
      assert.deepEqual(
        p.ids('scores-lesson-').filter(id => !/-(bar|hard)$/.test(id)),
        ['scores-lesson-ls1', 'scores-lesson-ls2', 'scores-lesson-ls3', 'scores-lesson-ls4'],
      );
      const texts = p.textsIn('scores-rows');
      assert.equal(texts[texts.indexOf('Module quiz') + 1], '7 of 24 passed · average 98%');
      assert.ok(texts.indexOf('Module quiz') > texts.indexOf('Without a quiz'));
    });

    await check(`${look}: each row says its quizzes in one sentence, and a hard one is named`, async () => {
      begin(look);
      serveAll();
      const p = await page();
      const hard = look === 'corporate' ? 'Hard for this cohort' : 'Hard for this class';
      assert.equal(p.label('scores-lesson-ls1'), 'Lesson 1, Everybody passed, 24 of 24 passed · average 100%');
      assert.equal(
        p.label('scores-lesson-ls2'),
        `Lesson 2, Two quizzes, ${hard}, Quiz a, 15 of 24 passed · average 79%, Quiz b, 3 of 24 passed · average 40%`,
      );
      assert.equal(p.label('scores-lesson-ls3'), 'Lesson 3, Nobody yet, Nobody has tried this quiz yet');
      assert.equal(p.all(x => x['data-testid'] === 'scores-lesson-ls2-hard').length, 1);
      assert.equal(p.all(x => x['data-testid'] === 'scores-lesson-ls1-hard').length, 0);
      // A bar per quiz somebody tried, with the share of the module's learners.
      const bars = (id: string) =>
        p.r.root
          .findAll(n => n.props.testID === `${id}-bar` && typeof n.props.progress === 'number')
          .map(n => n.props.progress);
      assert.deepEqual(bars('scores-lesson-ls2'), [15 / 24, 3 / 24]);
      assert.deepEqual(bars('scores-lesson-ls1'), [1]);
      assert.deepEqual(bars('scores-lesson-ls3'), []);
      // Quiz names only where there are several.
      assert.ok(!p.texts().includes('Quiz c'));
    });

    await check(`${look}: what each row opens, a lesson without a quiz too`, async () => {
      begin(look);
      serveAll();
      const p = await page();
      await p.press('scores-lesson-ls2');
      await p.press('scores-module-quiz');
      await p.press('scores-lesson-ls4');
      assert.deepEqual(went, ['/teacher/scores/ls2', '/teacher/scores/module/lv2', '/teacher/scores/ls4']);
      assert.equal(p.host('scores-lesson-ls2').props.role, 'button');
      assert.equal(p.host('scores-lesson-ls4').props.role, 'button');
      assert.equal(p.label('scores-lesson-ls4'), 'Lesson 4, Without a quiz, No quiz in this lesson');
      assert.ok(p.textsIn('scores-lesson-ls4').includes('No quiz in this lesson'));
      assert.ok(p.host('scores-lesson-ls4').findAll(n => n.props.name === 'chevron-right').length > 0);
    });
  }

  await check('each quiz of a lesson shows its own name and numbers', async () => {
    begin();
    serveAll();
    const p = await page();
    const shown = p.textsIn('scores-lesson-ls2');
    const at = (text: string) => shown.indexOf(text);
    assert.ok(at('Quiz a') >= 0, shown.join(' | '));
    assert.equal(shown[at('Quiz a') + 1], '15 of 24 passed · average 79%');
    assert.equal(shown[at('Quiz b') + 1], '3 of 24 passed · average 40%');
  });

  await check("a quiz's name in a row is in the interface's language", async () => {
    begin('kids', 'km');
    serveClass(MODULES);
    const two = lesson(2, 'Two quizzes', [
      quiz('a', { translations: { km: { lessonquizname: 'សំណួរទីមួយ' } } }),
      quiz('b'),
    ]);
    serve(paths.module('lv2'), ok(moduleAnswer([two])));
    const p = await page();
    assert.ok(p.textsIn('scores-lesson-ls2').includes('សំណួរទីមួយ'));
  });

  await check('a module that is gone renews the list of modules', async () => {
    begin();
    serveClass(MODULES);
    serve(paths.module('lv2'), { status: 404, body: { error: true } });
    await page();
    assert.equal(server.requests.filter(path => path === paths.overview()).length, 2);
  });

  await check('asking again asks for the modules too', async () => {
    begin();
    serveAll();
    const p = await page();
    assert.equal(server.requests.filter(path => path === paths.overview()).length, 1);
    serveClass([module_('lv2', 10, 'Adding, renamed')]);
    await p.press('teacher-refresh');
    assert.equal(server.requests.filter(path => path === paths.overview()).length, 2);
    assert.ok(p.texts().includes('Adding, renamed'));
  });

  await check('no module quiz, no row for it', async () => {
    begin();
    serveAll(null);
    const p = await page();
    assert.equal(p.has('scores-module-quiz'), false);
    assert.ok(!p.texts().includes('Module quiz'));
  });

  await check('equal numbers, or nobody anywhere: the first module in teaching order', async () => {
    for (const currents of [[4, 4], [0, 0]]) {
      begin();
      serveClass([module_('lv1', currents[0], 'Counting'), module_('lv2', currents[1], 'Adding')]);
      serve(paths.module('lv1'), ok(moduleAnswer(LESSONS)));
      const p = await page();
      assert.ok(server.requests.includes(paths.module('lv1')), String(currents));
      assert.ok(!server.requests.includes(paths.module('lv2')));
      assert.ok(p.texts().includes('Counting'));
    }
  });

  await check('a choice stays when the class changes and the module is there, else the default', async () => {
    begin();
    serveAll();
    serve(paths.module('lv3'), ok(moduleAnswer([lesson(1, 'Third module', [])])));
    const p = await page();
    await p.press('module-choice');
    await p.press('module-choice-dialog-option-lv3');
    assert.ok(p.texts().includes('Third module'));

    serve(paths.overview(C2), ok(answers.overview(C2, [module_('lv1', 9, 'Counting'), module_('lv3', 0, 'Taking away')])));
    serve(paths.module('lv3', C2), ok(moduleAnswer([lesson(1, 'Third, other class', [])])));
    await act(async () => {
      store.dispatch(TeacherChoiceActions.chooseClass(C2));
    });
    await p.rerender();
    assert.ok(p.texts().includes('Third, other class'));

    // A class without it: the module most of them are at.
    serve(paths.overview('s1'), ok(answers.overview('s1', [module_('lv1', 1, 'Counting')])));
    serve(paths.module('lv1'), ok(moduleAnswer([lesson(1, 'Only module', [])])));
    begin();
    store.dispatch(TeacherChoiceActions.chooseLevel('lv3'));
    serveClass([module_('lv1', 1, 'Counting')]);
    serve(paths.module('lv1'), ok(moduleAnswer([lesson(1, 'Only module', [])])));
    const q = await page();
    assert.ok(q.texts().includes('Only module'));
  });

  await check('another module shows its own grey blocks, never the lessons of the one before', async () => {
    begin();
    serveAll();
    serve(paths.module('lv1'), ok(moduleAnswer([lesson(1, 'First module', [])])));
    const p = await page();
    server.hold = true;
    await p.press('module-choice');
    await p.press('module-choice-dialog-option-lv1');
    assert.ok(p.has('teacher-loading'));
    assert.ok(p.has('module-choice'), 'another can still be chosen');
    assert.ok(!p.texts().includes('Two quizzes'));
  });

  await check('a module that cannot be read: said, with Retry, and another can be chosen', async () => {
    begin();
    serveClass(MODULES);
    serve(paths.module('lv2'), { network: true });
    const p = await page();
    assert.ok(p.has('teacher-unavailable-retry'));
    assert.ok(p.has('module-choice'));
  });

  await check('lessons kept from before stay, under a note, when asking again fails', async () => {
    begin();
    serveAll();
    const p = await page();
    serve(paths.module('lv2'), { status: 500 });
    await p.press('teacher-refresh');
    assert.ok(p.has('teacher-saved-note'));
    assert.match(p.textsIn('teacher-saved-note')[0], /^Showing what was saved on .+, \d\d:\d\d$/);
    assert.ok(p.texts().includes('Two quizzes'));
  });

  // The page's numbers are the module's: only an old answer of its own is noted.
  const EARLY = '2026-12-26T01:15:00.000Z';
  const LATE = '2026-12-26T05:50:00.000Z';
  const clock = (asof: string) =>
    [new Date(asof).getHours(), new Date(asof).getMinutes()]
      .map(n => String(n).padStart(2, '0'))
      .join(':');
  const moduleAt = (asof: string) => ok(moduleAnswer(LESSONS, { asof }));

  await check('old classes and an old overview over fresh lessons: no note', async () => {
    begin();
    serveAll();
    const p = await page();
    serve(paths.classes, { status: 500 });
    serve(paths.overview(), { status: 500 });
    serve(paths.module('lv2'), moduleAt(LATE));
    await p.press('teacher-refresh');
    assert.equal(p.has('teacher-saved-note'), false);
    assert.ok(p.texts().includes('Two quizzes'));
  });

  await check("old lessons: the note names their time, not the fresh overview's", async () => {
    begin();
    serveAll();
    serve(paths.module('lv2'), moduleAt(EARLY));
    const p = await page();
    serve(paths.overview(), ok({ ...answers.overview('s1', MODULES), asof: LATE }));
    serve(paths.module('lv2'), { status: 500 });
    await p.press('teacher-refresh');
    assert.ok(p.textsIn('teacher-saved-note')[0].endsWith(clock(EARLY)), p.textsIn('teacher-saved-note')[0]);
  });

  await check('no modules, and a class with nobody: "No modules yet" and no module field', async () => {
    begin();
    serveClass([]);
    const p = await page();
    assert.ok(p.texts().includes('No modules yet'));
    assert.equal(p.has('module-choice'), false);
    assert.equal(p.has('teacher-loading'), false);
  });

  await check('no classes: said, in the word of each design', async () => {
    for (const [look, text] of [
      ['kids', 'There are no classes yet. An admin adds them.'],
      ['corporate', 'There are no cohorts yet. An admin adds them.'],
    ] as const) {
      begin(look);
      serve(paths.classes, ok(answers.classes([])));
      const p = await page();
      assert.ok(p.texts().includes(text), look);
    }
  });

  await check('a wide window has two columns, read one after the other', async () => {
    begin();
    serveAll();
    shell.wide = true;
    const p = await page();
    const column = (n: number) => p.textsIn(`scores-column-${n}`);
    assert.ok(column(1).includes('Everybody passed') && column(1).includes('Nobody yet'));
    assert.ok(column(2).includes('Without a quiz') && column(2).includes('Module quiz'));
    assert.ok(!column(1).includes('Without a quiz'));
  });

  await check('Khmer: the app\'s own words, and names in their translation', async () => {
    begin('kids', 'km');
    serveClass(MODULES);
    const named = { ...LESSONS[1], translations: { km: { lessonname: 'បូកដល់ដប់' } } };
    serve(paths.module('lv2'), ok(moduleAnswer([named], { learners: people(24) })));
    const p = await page();
    assert.equal(p.label('scores-lesson-ls1'), 'មេរៀនទី 1, បូកដល់ដប់, ជាប់ 24 នាក់ ក្នុងចំណោម 24 នាក់ · មធ្យមភាគ 100%');
    const name = p.all(x => x.style !== undefined).find(n => n.children[0] === 'បូកដល់ដប់');
    assert.ok(name, 'the translated name is shown');
    assert.match(JSON.stringify(name!.props.style), /font-semi-body-km/);
  });
});
