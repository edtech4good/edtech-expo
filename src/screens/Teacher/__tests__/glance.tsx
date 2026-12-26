/**
 * My class on a wide window: a module's table (who passed which quiz), what
 * each cell shows and says, what a press opens, the lists beside it, and its
 * loading, failing and changing module. Real hooks and reducers, over a
 * stand-in server.
 */
import {
  act,
  answers,
  assert,
  ASOF,
  begin,
  check,
  lesson,
  moduleAnswer,
  module_,
  ok,
  open,
  paths,
  people,
  person,
  quiz,
  result,
  serve,
  serveClass,
  server,
  settle,
  shell,
  store,
  went,
  C1,
  C2,
  h,
} from './support/scoresWorld';
import { RN, state } from '../../../components/ui/__tests__/a11yHarness';
import { main } from './support/checks';
import { Provider } from 'react-redux';
import TestRenderer from 'react-test-renderer';
import { texts } from './support/i18n';
import type {
  TeacherModuleAnswer,
  TeacherOverviewAnswer,
  TeacherPerson,
} from '../../../models/Teacher';
import { columnWidth, gridHeights, nameWidth, newest, SIDE } from '../glance/gridLogic';

const Screen = require('../MyClassScreen').default;
const ModuleChoice = require('../parts/ModuleChoice').default;
const page = () => open(() => h(Screen));

const MODULES = [module_('lv1', 1, 'Counting'), module_('lv2', 2, 'Adding')];

const overviewFor = (
  learners: TeacherPerson[],
  over: Partial<TeacherOverviewAnswer> = {},
): TeacherOverviewAnswer => {
  const base = answers.overview(C1, MODULES);
  return {
    ...base,
    learners: learners.map(p => ({ ...base.learners[0], ...p, reasons: [] })),
    totals: { ...base.totals, learners: learners.length },
    ...over,
  };
};

/** A wide window of this width, in this design, with this class and module. */
async function wide({
  look = 'kids' as 'kids' | 'corporate',
  language = 'en' as 'en' | 'km',
  width = 1280,
  learners = people(3),
  module = moduleAnswer(MODULE.lessons, { learners: people(3) }),
  overview = {} as Partial<TeacherOverviewAnswer>,
  fontScale = 1,
  os = 'web' as 'web' | 'android',
} = {}) {
  begin(look, language);
  shell.wide = true;
  state.window = { width, height: 800, fontScale };
  state.os = os;
  serveClass(MODULES);
  serve(paths.overview(), ok(overviewFor(learners, overview)));
  serve(paths.module('lv2'), ok(module ?? moduleAnswer(MODULE.lessons, { learners: people(3) })));
  return page();
}
type Page = Awaited<ReturnType<typeof wide>>;

/** What a cell says, and what it shows. */
const said = (p: Page, id: string) => {
  const words = p.textsIn(id);
  return words[words.length - 1];
};
const shown = (p: Page, id: string) => p.textsIn(id).slice(0, -1).join('|');
const style = (p: Page, id: string) =>
  Object.assign({}, ...[p.host(id).props.style].flat(9).filter(Boolean));

const LEARNERS = people(4);
const quizResults = (rows: Array<[string, number, boolean?]>) =>
  rows.map(([id, best, passed]) => result(id, best, passed));

const MODULE: TeacherModuleAnswer = moduleAnswer(
  [
    // Out of order on purpose: columns follow the lesson numbers.
    lesson(3, 'No quiz here', []),
    lesson(2, 'Two quizzes', [
      quiz('a', { results: quizResults([['st1', 90], ['st2', 90], ['st3', 20]]) }),
      quiz('b', { results: quizResults([['st1', 80]]) }),
    ]),
    lesson(1, 'One quiz', [
      quiz('c', {
        results: quizResults([['st1', 80], ['st2', 79.6, false], ['st3', 40]]),
      }),
    ]),
  ],
  {
    learners: LEARNERS,
    levelquiz: { tried: 1, passed: 1, average: 100, hard: false, results: [result('st1', 100)] },
  },
);

const cell = (learner: string, column: string) => `glance-cell-${learner}-${column}`;

const overviewWith = (awards: number, certificates = 0) => ({
  newawards: Array.from({ length: awards }, (_, i) => ({
    studentid: `st${(i % 3) + 1}`,
    earnedat: `2026-12-${10 + i}T00:00:00.000Z`,
    level: { levelid: `aw${i}`, levelname: i === 0 ? null : `Module ${i}`, levelorder: 1 },
  })),
  newcertificates: Array.from({ length: certificates }, (_, i) => ({
    studentid: 'st2',
    issuedat: ASOF,
    scope: 'level' as const,
    scopeid: `c${i}`,
    name: 'Adding certificate',
  })),
});

main(async () => {
  await check('the columns share the width, never narrower than 96', () => {
    assert.equal(columnWidth(750, 4, 1), 150);
    assert.equal(columnWidth(400, 4, 1), 96);
    assert.equal(columnWidth(0, 0, 1), 96);
    // A smaller text than usual narrows nothing.
    assert.equal(columnWidth(400, 4, 0.85), 96);
  });

  // The widths of the table's words in the app's fonts, as shares of the font
  // size, measured in a browser. A Khmer line may break between these words.
  const WIDTHS = {
    en: {
      kids: { ' ': 0.24, of: 0.98, Lesson: 3.46, Module: 3.77, quiz: 2.1, one: 0.55, n200: 1.87, percent: 2 },
      corporate: { ' ': 0.18, of: 1.04, Lesson: 3.41, Module: 3.64, quiz: 1.97, one: 0.55, n200: 2.03, percent: 2.18 },
    },
    km: { ' ': 0.26, part: 1.33, among: 3.18, lesson: 3.19, test: 1.92, module: 2.28, one: 0.58, n200: 1.73, percent: 2.03, two: 1.15 },
  };
  /** How many lines words take in a width; a word wider than it takes too many. */
  const lines = (words: Array<[number, boolean]>, size: number, width: number, space: number) => {
    let count = 1;
    let used = 0;
    for (const [word, spaced] of words) {
      const w = word * size;
      if (w > width) return 99;
      const gap = used && spaced ? space * size : 0;
      if (used + gap + w > width) {
        count += 1;
        used = w;
      } else used += gap + w;
    }
    return count;
  };

  await check('with larger text every word of the table still fits the lines of its row', () => {
    for (const look of ['kids', 'corporate'] as const) {
      for (const language of ['en', 'km'] as const) {
        for (const fontScale of [1, 1.3, 1.5, 1.8, 2]) {
          for (const columns of [5, 9]) {
            for (const learners of [7, 200]) {
              const at = `${look} ${language} ${fontScale}x ${columns} columns ${learners}`;
              const size = (look === 'kids' ? 14 : 13) * fontScale;
              const width = columnWidth(900, columns, fontScale);
              const km = language === 'km';
              const en = WIDTHS.en[look];
              const space = km ? WIDTHS.km[' '] : en[' '];
              const count = km ? WIDTHS.km : en;
              const n = learners === 200 ? count.n200 : count.one;
              const of = (a: number, b: number): Array<[number, boolean]> =>
                km
                  ? [[a, false], [WIDTHS.km.part, true], [WIDTHS.km.among, false], [b, true]]
                  : [[a, false], [en.of, true], [b, true]];
              const fits = (words: Array<[number, boolean]>, side: number, most: number, what: string) =>
                assert.ok(lines(words, size, width - 2 * side, space) <= most, `${at}: ${what}`);
              fits(of(n, n), SIDE.foot, 2, 'the last row');
              fits(of(count.one, count.one), SIDE.mark, 2, '"1 of 2"');
              fits([[count.percent, false]], SIDE.mark, 1, 'a percent');
              fits(
                km
                  ? [[WIDTHS.km.lesson, false], [WIDTHS.km.two, true]]
                  : [[en.Lesson, false], [2 * en.one, true]],
                SIDE.head, 1, '"Lesson 12"',
              );
              fits(
                km
                  ? [[WIDTHS.km.test, false], [WIDTHS.km.module, false]]
                  : [[en.Module, false], [en.quiz, true]],
                SIDE.head, 2, '"Module quiz"',
              );
              const line = km ? Math.round((look === 'kids' ? 14 : 13) * 1.6) : 18;
              const heights = gridHeights(line, fontScale);
              for (const [height, held] of [[heights.row, 2], [heights.foot, 2], [heights.head, 3]]) {
                assert.ok(height > held * line * fontScale + 1, `${at}: ${held} lines in ${height}`);
              }
            }
          }
        }
      }
    }
  });

  await check("the names' column grows with the text, up to one and a half times", () => {
    assert.deepEqual(
      [0.85, 1, 1.3, 1.5, 1.8, 2].map(nameWidth).map(Math.round),
      [150, 150, 195, 225, 225, 225],
    );
    assert.equal(columnWidth(1225, 5, 2), 200);
  });

  await check('at most five new things, the newest first', () => {
    const times = ['2026-12-01', '2026-12-05', '2026-12-03', '2026-12-09', '2026-12-02', '2026-12-04'];
    assert.deepEqual(newest(times, t => t), [
      '2026-12-09', '2026-12-05', '2026-12-04', '2026-12-03', '2026-12-02',
    ]);
  });

  for (const look of ['kids', 'corporate'] as const) {
    await check(`${look}: columns are the quizzes in teaching order, the module quiz last`, async () => {
      const p = await wide({ look, learners: LEARNERS, module: MODULE });
      assert.deepEqual(p.ids('glance-head-'), [
        'glance-head-ls1',
        'glance-head-ls2',
        'glance-head-module-quiz',
      ]);
      assert.equal(p.label('glance-head-ls2'), 'Lesson 2, Two quizzes');
      assert.equal(p.label('glance-head-module-quiz'), 'Module quiz');
    });

    await check(`${look}: a cell shows and says passed, the best try, "1 of 2" or nothing tried`, async () => {
      const p = await wide({ look, learners: LEARNERS, module: MODULE });
      const is = (learner: string, column: string, words: string, sentence: string) => {
        assert.equal(shown(p, cell(learner, column)), words, `${learner} ${column}`);
        assert.equal(said(p, cell(learner, column)), sentence);
      };
      is('st1', 'ls1', '', 'Learner 1, Lesson 1: Passed');
      is('st2', 'ls1', '79%', 'Learner 2, Lesson 1: best 79%');
      is('st3', 'ls1', '40%', 'Learner 3, Lesson 1: best 40%');
      is('st4', 'ls1', '–', 'Learner 4, Lesson 1: Not tried');
      is('st1', 'ls2', '', 'Learner 1, Lesson 2: Passed');
      is('st2', 'ls2', '1 of 2', 'Learner 2, Lesson 2: 1 of 2');
      is('st3', 'ls2', '0 of 2', 'Learner 3, Lesson 2: 0 of 2');
      is('st4', 'ls2', '–', 'Learner 4, Lesson 2: Not tried');
      is('st1', 'module-quiz', '', 'Learner 1, Module quiz: Passed');
      // A passed cell is a check, not only a colour.
      assert.equal(p.all(n => n.name === 'check').length > 1, true);
    });

    await check(`${look}: the last row counts who passed all quizzes of a column`, async () => {
      const p = await wide({ look, learners: LEARNERS, module: MODULE });
      for (const [column, label, passed] of [
        ['ls1', 'Lesson 1', 1],
        ['ls2', 'Lesson 2', 1],
        ['module-quiz', 'Module quiz', 1],
      ] as const) {
        assert.equal(shown(p, `glance-passed-${column}`), `${passed} of 4`);
        assert.equal(said(p, `glance-passed-${column}`), `Passed, ${label}: ${passed} of 4`);
      }
    });
  }

  await check('a module without a quiz of its own has no such column', async () => {
    const p = await wide({ learners: LEARNERS, module: { ...MODULE, levelquiz: null } });
    assert.deepEqual(p.ids('glance-head-'), ['glance-head-ls1', 'glance-head-ls2']);
  });

  await check('learners who do not take the module have no row', async () => {
    const p = await wide({ learners: people(6), module: moduleAnswer(MODULE.lessons, { learners: people(2) }) });
    assert.deepEqual(p.ids('glance-row-'), ['glance-row-st1', 'glance-row-st2']);
    assert.equal(shown(p, 'glance-passed-ls1').endsWith('of 2'), true);
  });

  for (const count of [10, 11, 200]) {
    await check(`${count} learners: ten rows first, "Show all" above ten`, async () => {
      const learners = people(count);
      const p = await wide({ learners, module: moduleAnswer(MODULE.lessons, { learners }) });
      assert.equal(p.ids('glance-row-').length, 10);
      assert.equal(p.has('glance-show-all'), count > 10);
      const words = p.texts();
      assert.equal(words.includes(`10 of ${count} learners shown`), count > 10);
      if (count === 10) return;
      await p.press('glance-show-all');
      assert.equal(p.ids('glance-row-').length, count);
      assert.equal(p.has('glance-show-all'), false);
      assert.ok(!p.texts().some(s => s.endsWith('learners shown')));
    });
  }

  await check('two learners with one first name are told apart in the table and the new lists', async () => {
    const learners = [
      { studentid: 'st1', firstname: 'Kid', username: 'kid.one' },
      { studentid: 'st2', firstname: 'kid ', username: 'kid.two' },
      person('st3', 'Alone'),
    ];
    const p = await wide({
      learners,
      module: moduleAnswer(MODULE.lessons, { learners }),
      overview: overviewWith(3),
    });
    assert.deepEqual(p.textsIn('glance-name-st1'), ['Kid', 'kid.one']);
    assert.deepEqual(p.textsIn('glance-name-st3'), ['Alone']);
    assert.equal(p.label('glance-name-st2'), 'kid, kid.two');
    assert.equal(said(p, cell('st1', 'ls1')), 'Kid, kid.one, Lesson 1: Passed');
    assert.deepEqual(p.textsIn('glance-earned-st1-aw0').slice(0, 2), ['Kid', 'kid.one']);
    assert.ok(p.label('glance-earned-st2-aw1').startsWith('kid, kid.two, '));
    assert.ok(p.label('glance-earned-st3-aw2').startsWith('Alone, '));
    assert.ok(!p.textsIn('glance-earned-st3-aw2').includes('st3.k'));
  });

  await check('a shared name is told apart only among those who take the module', async () => {
    const learners = [
      { studentid: 'st1', firstname: 'Kid', username: 'kid.one' },
      { studentid: 'st2', firstname: 'Kid', username: 'kid.two' },
    ];
    const p = await wide({ learners, module: moduleAnswer(MODULE.lessons, { learners: [learners[0]] }) });
    assert.deepEqual(p.textsIn('glance-name-st1'), ['Kid']);
  });

  await check('a Khmer name of a learner or a lesson has room for its lowest signs', async () => {
    const learners = [person('st1', 'ស្រីពៅ')];
    const module = moduleAnswer(
      [lesson(1, 'ការដកលេខ', [quiz('c')]), lesson(2, 'Plain', [quiz('d')])],
      { learners },
    );
    const { khmerRoom } = require('../../../components/ui/khmerRoom');
    const held = RN.PixelRatio.getFontScale;
    try {
      // A browser and a phone, at the usual size and at twice it: the room is
      // asked for the sizes as written, and follows the system's size by itself.
      for (const [os, fontScale] of [['web', 1], ['web', 2], ['android', 1], ['android', 2]] as const) {
        RN.PixelRatio.getFontScale = () => (os === 'web' ? 1 : fontScale);
        const p = await wide({ learners, module, fontScale, os });
        const styleOf = (id: string, words: string) => {
          const node = p
            .host(id)
            .findAll(n => typeof n.type === 'string' && n.children.includes(words))[0];
          return Object.assign({}, ...[node.props.style].flat(9).filter(Boolean));
        };
        const padding = (id: string, words: string) => parseFloat(styleOf(id, words).paddingBottom ?? '0');
        const lessonName = styleOf('glance-head-ls1', 'ការដកលេខ');
        const room = khmerRoom(parseFloat(lessonName.fontSize), parseFloat(lessonName.lineHeight), 2);
        const at = `${os} ${fontScale}x`;
        assert.ok(Math.abs(padding('glance-head-ls1', 'ការដកលេខ') - (room?.paddingBottom ?? 0)) < 0.01, `lesson ${at}`);
        if (fontScale === 1) assert.ok(room, `room ${at}`);
        assert.equal(padding('glance-head-ls2', 'Plain'), 0);
        assert.ok(padding('glance-name-st1', 'ស្រីពៅ') > 0 || fontScale > 1, `learner ${at}`);
      }
    } finally {
      RN.PixelRatio.getFontScale = held;
    }
  });

  for (const os of ['web', 'android'] as const) {
  await check(`${os}: after "Show all" the focus is on the first name it brought`, async () => {
    const learners = people(12);
    await wide({ os, learners, module: moduleAnswer(MODULE.lessons, { learners }) });
    // Drawn again, with nodes that say when they get the focus.
    const focused: string[] = [];
    let r!: TestRenderer.ReactTestRenderer;
    act(() => {
      r = TestRenderer.create(h(Provider as any, { store }, h(Screen)), {
        createNodeMock: element => ({
          focus: () => focused.push((element.props as any)['data-testid']),
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
          contains: () => false,
        }),
      });
    });
    await settle();
    assert.deepEqual(focused, []);
    const button = r.root.findAll(
      n => n.props.testID === 'glance-show-all' && typeof n.props.onPress === 'function',
    )[0];
    act(() => {
      button.props.onPress({});
    });
    await settle();
    assert.deepEqual(focused, ['glance-name-st11']);
    act(() => r.unmount());
  });
  }

  await check('"Show all" is a button of at least 48', async () => {
    const learners = people(12);
    for (const look of ['kids', 'corporate'] as const) {
      const p = await wide({ look, learners, module: moduleAnswer(MODULE.lessons, { learners }) });
      const button = p.r.root.findAll(n => n.props.testID === 'glance-show-all')[0];
      assert.equal(button.props.size, 'lg', look);
    }
  });

  await check('a name and a head are buttons that fill at least 48, their ring inside', async () => {
    assert.ok(gridHeights(18, 1).row >= 49 && gridHeights(18, 0.85).head >= 49);
    const p = await wide({ learners: LEARNERS, module: MODULE });
    for (const id of ['glance-name-st1', 'glance-head-ls1']) {
      const flat = style(p, id);
      for (const side of ['margin', 'marginTop', 'marginBottom']) {
        assert.ok(!parseFloat(flat[side] ?? '0'), `${id} ${side}`);
      }
      assert.equal(parseFloat(flat.outlineOffset), -2, id);
    }
    assert.equal(parseFloat(style(p, 'glance-name-st1').paddingLeft ?? style(p, 'glance-name-st1').paddingInline), 14);
  });

  await check('a head reached by keyboard is brought into view, one pressed by mouse is not', async () => {
    const p = await wide({ learners: LEARNERS, module: MODULE });
    const head = p.r.root.findAll(
      n => n.props.testID === 'glance-head-ls2' && typeof n.props.onFocus === 'function',
    )[0];
    const asked: unknown[] = [];
    const target = (keyboard: boolean) => ({
      matches: (selector: string) => keyboard && selector === ':focus-visible',
      scrollIntoView: (options: unknown) => asked.push(options),
    });
    act(() => {
      head.props.onFocus({ target: target(false) });
    });
    assert.deepEqual(asked, []);
    act(() => {
      head.props.onFocus({ target: target(true) });
    });
    assert.deepEqual(asked, [{ block: 'nearest', inline: 'nearest' }]);
    // A browser that does not know the selector: nothing moves, nothing throws.
    act(() => {
      head.props.onFocus({
        target: {
          matches: () => {
            throw new Error('not a valid selector');
          },
          scrollIntoView: (options: unknown) => (asked as unknown[]).push(options),
        },
      });
    });
    assert.equal(asked.length, 1);
    await settle();
  });

  for (const language of ['en', 'km'] as const) {
    await check(`${language}: a module without any quiz is one sentence, with no table and no legend`, async () => {
      const module = moduleAnswer([lesson(1, 'Only reading', []), lesson(2, 'More reading', [])], {
        learners: LEARNERS,
      });
      const p = await wide({ language, learners: LEARNERS, module });
      assert.deepEqual(p.textsIn('glance-no-quiz'), [texts(language)('teacher.grid.noQuiz')]);
      assert.equal(p.has('glance-table'), false);
      assert.equal(p.has('glance-legend'), false);
      assert.equal(p.has('glance-module'), true);
    });
  }

  await check('a module whose only quiz is its own has a table and a legend', async () => {
    const p = await wide({ learners: LEARNERS, module: { ...MODULE, lessons: [] } });
    assert.deepEqual(p.ids('glance-head-'), ['glance-head-module-quiz']);
    assert.equal(p.has('glance-legend'), true);
    assert.equal(p.has('glance-no-quiz'), false);
  });

  /** The place the table stands in tells its width, as a browser would. */
  const measure = async (p: Page, width: number) => {
    const node = p.r.root.findAll(
      n => n.props.testID === 'glance-place' && typeof n.props.onLayout === 'function',
    )[0];
    act(() => {
      node.props.onLayout({ nativeEvent: { layout: { width, height: 100 } } });
    });
    await settle();
  };
  const columnOf = (p: Page, role: string) =>
    parseFloat(p.all(n => n.role === role)[1].props.style.width);

  await check('the measured width gives the columns theirs, also for the next module at once', async () => {
    const p = await wide({ learners: LEARNERS, module: MODULE });
    assert.equal(columnOf(p, 'columnheader'), 96);
    await measure(p, 752);
    assert.equal(columnOf(p, 'columnheader'), 200);
    // The next module: grey rows, then its table, with the width already known.
    serve(paths.module('lv1'), ok(MODULE));
    server.hold = true;
    await p.press('glance-module');
    await p.press('glance-module-dialog-option-lv1');
    assert.equal(p.has('glance-loading'), true);
    assert.equal(p.has('glance-place'), true);
    await measure(p, 752);
    server.hold = false;
    await act(async () => {
      server.held.splice(0).forEach(go => go());
    });
    await settle();
    assert.equal(columnOf(p, 'columnheader'), 200);
  });

  const flatOf = (n: any) => Object.assign({}, ...[n.props.style].flat(9).filter(Boolean));
  /** The drawn text holding these words. */
  const textNode = (p: Page, id: string, words: string) =>
    p.host(id).findAll(n => typeof n.type === 'string' && n.children.includes(words))[0];

  await check('a head shows its label and the name of its lesson, a name button the name', async () => {
    const p = await wide({ learners: LEARNERS, module: MODULE });
    assert.deepEqual(p.textsIn('glance-head-ls2'), ['Lesson 2', 'Two quizzes']);
    assert.deepEqual(p.textsIn('glance-head-module-quiz'), ['Module quiz']);
    assert.deepEqual(p.textsIn('glance-name-st3'), ['Learner 3']);
  });

  await check('a name and the name of a lesson are cut after two lines', async () => {
    const p = await wide({ learners: LEARNERS, module: MODULE });
    // What a browser is told for numberOfLines.
    assert.equal(flatOf(textNode(p, 'glance-name-st1', 'Learner 1')).WebkitLineClamp, 2);
    assert.equal(flatOf(textNode(p, 'glance-head-ls2', 'Two quizzes')).WebkitLineClamp, 2);
  });

  await check('a try below 80 is in the warning colour', async () => {
    for (const look of ['kids', 'corporate'] as const) {
      const p = await wide({ look, learners: LEARNERS, module: MODULE });
      const { colors } = require(`../../../themes/tokens/${look}`).default;
      assert.notEqual(colors.warningText, colors.onSurfaceVariant);
      // As a browser is given a colour.
      const rgba = (hex: string) =>
        `rgba(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',')},1.00)`;
      assert.equal(flatOf(textNode(p, cell('st2', 'ls1'), '79%')).color, rgba(colors.warningText), look);
    }
  });

  await check('the legend names the three marks', async () => {
    const p = await wide({ learners: LEARNERS, module: MODULE });
    const en = texts('en');
    assert.deepEqual(p.textsIn('glance-legend'), [
      en('teacher.passed'),
      `60% ${en('teacher.grid.best')}`,
      `– ${en('teacher.notTried')}`,
    ]);
    assert.ok(p.host('glance-legend').findAll(n => (n.props as any).name === 'check').length > 0);
  });

  await check('on the web the names stay at the left, and a head is brought clear of them', async () => {
    const p = await wide({ learners: LEARNERS, module: MODULE });
    for (const name of p.all(n => n.role === 'rowheader')) {
      const flat = flatOf(name);
      assert.equal(flat.position, 'sticky');
      assert.equal(parseFloat(flat.left), 0);
    }
    // Every head stops beside them when it is scrolled to; the scroller keeps no
    // room of its own, or a name would count as hidden and move the table.
    const heads = p.all(n => String(n['data-testid']).startsWith('glance-head-'));
    assert.ok(heads.length > 1);
    for (const head of heads) assert.equal(parseFloat(flatOf(head).scrollMarginLeft), 150);
    assert.equal(style(p, 'glance-scroll').scrollPaddingLeft, undefined);
  });

  await check('on a phone system the head and the last row are as high beside the names as in the cells', async () => {
    // At the usual text size the head, a row and the last row all differ.
    const p = await wide({ os: 'android', learners: LEARNERS, module: MODULE });
    const heights = gridHeights(18, 1);
    assert.equal(new Set([heights.head, heights.row, heights.foot]).size, 3);
    const heightOf = (n: any) => parseFloat(flatOf(n).height);
    const inCells = p.host('glance-scroll').findAll(n => typeof n.type === 'string');
    const rowOf = (id: string) =>
      inCells.filter(n => n.findAll(c => c.props['data-testid'] === id).length && flatOf(n).flexDirection === 'row');
    for (const [id, height] of [
      ['glance-head-ls1', heights.head],
      ['glance-passed-ls1', heights.foot],
    ] as const) {
      const rows = rowOf(id).filter(n => flatOf(n).height !== undefined);
      assert.equal(rows.length, 1, id);
      assert.equal(heightOf(rows[0]), height, id);
    }
  });

  // Khmer lines are higher than Latin ones, also on a page in English.
  for (const look of ['kids', 'corporate'] as const) {
    for (const [what, learners, lessonName] of [
      ["a learner's", [person('st1', 'ស្រីពៅ')], 'Plain'],
      ["a lesson's", [person('st1', 'Plain')], 'ការដកលេខ'],
    ] as const) {
      await check(`${look}: ${what} Khmer name on an English page makes the rows higher`, async () => {
        const module = moduleAnswer([lesson(1, lessonName, [quiz('c')])], { learners: [...learners] });
        const p = await wide({ look, learners: [...learners], module });
        const line = Math.round((look === 'kids' ? 14 : 13) * 1.6);
        assert.ok(line > 18);
        assert.equal(parseFloat(style(p, 'glance-row-st1').height), gridHeights(line, 1).row);
      });
    }
    await check(`${look}: with Latin names on an English page the rows are the lower ones`, async () => {
      const p = await wide({ look, learners: LEARNERS, module: MODULE });
      assert.equal(parseFloat(style(p, 'glance-row-st1').height), gridHeights(18, 1).row);
    });
  }

  await check('another module starts again at ten learners', async () => {
    const learners = people(12);
    const p = await wide({ learners, module: moduleAnswer(MODULE.lessons, { learners }) });
    serve(paths.module('lv1'), ok(moduleAnswer(MODULE.lessons, { learners })));
    await p.press('glance-show-all');
    assert.equal(p.ids('glance-row-').length, 12);
    await p.press('glance-module');
    await p.press('glance-module-dialog-option-lv1');
    assert.equal(p.ids('glance-row-').length, 10);
    // Back to a module whose answer is still at hand: no grey rows in between.
    await p.press('glance-show-all');
    await p.press('glance-module');
    await p.press('glance-module-dialog-option-lv2');
    assert.equal(p.ids('glance-row-').length, 10);
  });

  await check('a refresh that brings the same answer draws no name and no cell again', async () => {
    const cells = require('../glance/GridCells');
    const drawn = { names: 0, cells: 0 };
    const real = { NameCell: cells.NameCell.type, CellRow: cells.CellRow.type };
    cells.NameCell.type = (props: unknown) => ((drawn.names += 1), real.NameCell(props));
    cells.CellRow.type = (props: unknown) => ((drawn.cells += 1), real.CellRow(props));
    try {
      const p = await wide({ learners: LEARNERS, module: MODULE });
      assert.ok(drawn.names >= 4 && drawn.cells >= 4);
      drawn.names = drawn.cells = 0;
      // The server's time differs at every answer; nothing else does.
      const later = new Date(Date.parse(MODULE.asof) + 60_000).toISOString();
      serve(paths.module('lv2'), ok(JSON.parse(JSON.stringify({ ...MODULE, asof: later }))));
      await p.press('teacher-refresh');
      assert.deepEqual(drawn, { names: 0, cells: 0 });
      // And an answer that differs is drawn.
      serve(paths.module('lv2'), ok({ ...MODULE, levelquiz: null }));
      await p.press('teacher-refresh');
      assert.ok(drawn.cells >= 4);
    } finally {
      cells.NameCell.type = real.NameCell;
      cells.CellRow.type = real.CellRow;
    }
  });

  await check("an answer that differs only in a learner's name, a lesson's name or one result is drawn", async () => {
    const renamed = { ...MODULE, learners: MODULE.learners.map((l, i) => (i ? l : { ...l, firstname: 'Renamed' })) };
    const lessonRenamed = {
      ...MODULE,
      lessons: MODULE.lessons.map(l => (l.lessonid === 'ls1' ? { ...l, lessonname: 'Another name' } : l)),
    };
    const resultChanged = {
      ...MODULE,
      lessons: MODULE.lessons.map(l =>
        l.lessonid !== 'ls1'
          ? l
          : {
              ...l,
              quizzes: l.quizzes.map(q => ({
                ...q,
                results: q.results.map(r => (r.studentid === 'st1' ? { ...r, best: 30, passed: false } : r)),
              })),
            },
      ),
    };
    for (const [what, changed, id] of [
      ["a learner's name", renamed, 'glance-name-st1'],
      ["a lesson's name", lessonRenamed, 'glance-head-ls1'],
      ['one result', resultChanged, cell('st1', 'ls1')],
    ] as const) {
      const p = await wide({ learners: LEARNERS, module: MODULE });
      const before = [p.label(id), ...p.textsIn(id)].join('|');
      serve(paths.module('lv2'), ok(changed));
      await p.press('teacher-refresh');
      assert.notEqual([p.label(id), ...p.textsIn(id)].join('|'), before, what);
    }
  });

  await check("an answer in which only a learner's best try changed shows the new number", async () => {
    const better = {
      ...MODULE,
      lessons: MODULE.lessons.map(l => ({
        ...l,
        quizzes: l.quizzes.map(q => ({
          ...q,
          results: q.results.map(r => (l.lessonid === 'ls1' && r.studentid === 'st3' ? { ...r, best: 60 } : r)),
        })),
      })),
    };
    const p = await wide({ learners: LEARNERS, module: MODULE });
    assert.equal(shown(p, cell('st3', 'ls1')), '40%');
    serve(paths.module('lv2'), ok(better));
    await p.press('teacher-refresh');
    assert.equal(shown(p, cell('st3', 'ls1')), '60%');
  });

  await check('another class with the same module starts again at ten learners', async () => {
    const learners = people(12);
    const same = moduleAnswer(MODULE.lessons, { learners });
    const p = await wide({ learners, module: same });
    serve(paths.overview(C2), ok({ ...overviewFor(learners), ...{ modules: MODULES } }));
    serve(paths.module('lv2', C2), ok(same));
    const choose = async (id: string) => {
      await p.press('class-choice');
      await p.press(`class-choice-dialog-option-${id}`);
    };
    // Both classes' answers at hand, so that no grey rows stand in between.
    await choose(C2);
    await choose(C1);
    await p.press('glance-show-all');
    assert.equal(p.ids('glance-row-').length, 12);
    await choose(C2);
    assert.equal(p.label('glance-module'), 'Module, Adding');
    assert.equal(p.ids('glance-row-').length, 10);
  });

  await check('a module that is gone has the overview asked for again, once', async () => {
    const p = await wide();
    serve(paths.module('lv1'), { status: 404, body: { error: true } });
    server.requests.length = 0;
    await p.press('glance-module');
    await p.press('glance-module-dialog-option-lv1');
    await p.rerender();
    assert.equal(server.requests.filter(r => r === paths.overview()).length, 1);
  });

  await check('an award of somebody no longer in the class has no row', async () => {
    const p = await wide({
      learners: people(1),
      module: moduleAnswer(MODULE.lessons, { learners: people(1) }),
      overview: overviewWith(3, 1),
    });
    assert.deepEqual(p.ids('glance-earned-'), ['glance-earned-st1-aw0']);
    assert.equal(p.has('glance-new-certificates'), false);
  });

  await check('"Last 7 days" stands below the table also when there is nothing new', async () => {
    const halves = (p: Page) =>
      p.host('glance-below').children.map(half =>
        typeof half === 'string'
          ? false
          : half.findAll(n => n.props['data-testid'] === 'teacher-recent').length > 0,
      );
    let p = await wide({ width: 1099 });
    assert.deepEqual(halves(p), [false, true]);
    p = await wide({ width: 1099, overview: overviewWith(1) });
    assert.deepEqual(halves(p), [true, false]);
  });

  await check('a class without a module says so', async () => {
    begin();
    shell.wide = true;
    state.window = { width: 1280, height: 800, fontScale: 1 };
    state.os = 'web';
    serveClass([]);
    serve(paths.overview(), ok({ ...overviewFor(people(1)), modules: [] }));
    const p = await page();
    assert.ok(p.texts().includes(texts('en')('teacher.learner.noModules')));
    assert.equal(p.has('glance-table'), false);
  });

  await check('a name opens the learner, a head the quiz page', async () => {
    const p = await wide({ learners: LEARNERS, module: MODULE });
    await p.press('glance-name-st2');
    await p.press('glance-head-ls2');
    await p.press('glance-head-module-quiz');
    assert.deepEqual(went, [
      { pathname: '/teacher/learners/[studentid]', params: { studentid: 'st2' } },
      '/teacher/scores/ls2',
      '/teacher/scores/module/lv2',
    ] as unknown as string[]);
  });

  await check('on the web it is a table with rows, headers and cells', async () => {
    const p = await wide({ learners: LEARNERS, module: MODULE });
    const count = (role: string) => p.all(n => n.role === role).length;
    assert.equal(count('table'), 1);
    assert.equal(count('row'), 6);
    assert.equal(count('columnheader'), 4);
    assert.equal(count('rowheader'), 5);
    assert.equal(count('cell'), 15);
  });

  for (const language of ['en', 'km'] as const) {
    for (const fontScale of [1, 2]) {
      await check(`${language} at text size ${fontScale}: the two halves of a phone system have equal rows`, async () => {
        const p = await wide({ language, fontScale, os: 'android', learners: LEARNERS, module: MODULE });
        const heights = gridHeights(language === 'km' ? 22 : 18, fontScale);
        const names = p.host('glance-names');
        const nameRows = names.findAll(n => typeof n.type === 'string' && n.props.role === 'rowheader');
        const heightOf = (n: any) => parseFloat(Object.assign({}, ...[n.props.style].flat(9).filter(Boolean)).height);
        // Four learners and the last row, beside four rows of cells and theirs.
        assert.deepEqual(nameRows.map(heightOf), [
          heights.row, heights.row, heights.row, heights.row, heights.foot,
        ]);
        assert.deepEqual(
          p.ids('glance-row-').map(id => parseFloat(style(p, id).height)),
          [heights.row, heights.row, heights.row, heights.row],
        );
        const head = names.findAll(n => typeof n.type === 'string' && n.props.role === 'columnheader')[0];
        assert.equal(heightOf(head), heights.head);
      });
    }
  }

  for (const os of ['web', 'android'] as const) {
    await check(`${os} at text size 2: the drawn columns take the larger widths`, async () => {
      const p = await wide({ os, fontScale: 2, learners: LEARNERS, module: MODULE });
      const widthOf = (n: any) =>
        parseFloat(Object.assign({}, ...[n.props.style].flat(9).filter(Boolean)).width);
      const byRole = (role: string) => p.all(n => n.role === role);
      for (const id of ['glance-head-ls1']) {
        const head = byRole('columnheader').find(n => n.findAll(c => c.props['data-testid'] === id).length);
        assert.equal(widthOf(head), 192);
      }
      for (const name of byRole('rowheader')) assert.equal(widthOf(name), 225);
      assert.equal(widthOf(byRole('columnheader')[0]), 225);
      if (os === 'android') assert.equal(widthOf(p.host('glance-names')), 225);
    });
  }

  await check('the rows grow with the text size and hold two lines', () => {
    assert.ok(gridHeights(22, 2).row >= 2 * 22 * 2);
    assert.ok(gridHeights(22, 2).head >= 3 * 22 * 2);
    assert.ok(gridHeights(22, 2).foot >= 2 * 22 * 2);
    assert.equal(gridHeights(18, 1).row, 49);
  });

  for (const count of [0, 1, 6]) {
    await check(`${count} new awards: ${Math.min(count, 5)} rows, and no heading when there are none`, async () => {
      const p = await wide({ overview: overviewWith(count) });
      assert.equal(p.ids('glance-earned-').length, Math.min(count, 5));
      assert.equal(p.has('glance-new-awards'), count > 0);
      assert.equal(p.has('glance-new-certificates'), false);
    });
  }

  await check('new awards are newest first; a missing module name says "Module"', async () => {
    const p = await wide({ overview: overviewWith(2, 1) });
    assert.deepEqual(p.ids('glance-earned-'), [
      'glance-earned-st2-aw1',
      'glance-earned-st1-aw0',
      'glance-earned-st2-level-c0',
    ]);
    assert.equal(p.label('glance-earned-st1-aw0'), `Learner 1, ${texts('en')('awards.module')}`);
    assert.equal(p.label('glance-earned-st2-level-c0'), 'Learner 2, Adding certificate');
    // Each list under its own heading.
    assert.ok(p.textsIn('glance-new-awards').includes(texts('en')('teacher.newAwards')));
    assert.ok(p.textsIn('glance-new-certificates').includes(texts('en')('teacher.newCertificates')));
    await p.press('glance-earned-st2-aw1');
    assert.deepEqual(went, [
      { pathname: '/teacher/learners/[studentid]', params: { studentid: 'st2' } },
    ] as unknown as string[]);
  });

  await check('from 1100 the lists stand beside the table, below it under that', async () => {
    let p = await wide({ width: 1100 });
    assert.equal(p.has('glance-side'), true);
    assert.equal(p.has('glance-below'), false);
    p = await wide({ width: 1099, overview: overviewWith(1) });
    assert.equal(p.has('glance-below'), true);
    assert.equal(p.has('teacher-look'), true);
    assert.equal(p.has('teacher-recent'), true);
    assert.equal(p.has('glance-new-awards'), true);
  });

  await check('a phone asks for no module and shows no table', async () => {
    begin();
    serveClass(MODULES);
    serve(paths.overview(), ok(overviewFor(people(3))));
    const p = await page();
    assert.equal(p.has('teacher-glance'), false);
    assert.equal(p.has('teacher-recent'), true);
    assert.deepEqual(server.requests, [paths.classes, paths.overview()]);
  });

  await check('a module that cannot be had says so with Retry; the rest of the page stays', async () => {
    const p = await wide();
    serve(paths.module('lv1'), { status: 500, body: { error: true } });
    await p.press('glance-module');
    await p.press('glance-module-dialog-option-lv1');
    assert.equal(p.has('glance-unavailable'), true);
    assert.equal(p.has('glance-table'), false);
    assert.equal(p.has('teacher-recent'), true);
    serve(paths.module('lv1'), ok(moduleAnswer(MODULE.lessons, { learners: people(2) })));
    await p.press('glance-retry');
    assert.equal(p.ids('glance-row-').length, 2);
  });

  await check('another module chosen while the first still loads is the one shown', async () => {
    begin();
    shell.wide = true;
    state.window = { width: 1280, height: 800, fontScale: 1 };
    state.os = 'web';
    serveClass(MODULES);
    serve(paths.overview(), ok(overviewFor(people(3))));
    server.hold = true;
    const p = await page();
    await act(async () => {
      server.held.splice(0).forEach(go => go());
    });
    await settle();
    await act(async () => {
      server.held.splice(0).forEach(go => go());
    });
    await settle();
    assert.equal(p.has('glance-loading'), true);
    assert.ok(p.textsIn('glance-loading').includes(texts('en')('teacher.loading')));
    serve(paths.module('lv1'), ok(moduleAnswer(MODULE.lessons, { learners: people(1) })));
    serve(paths.module('lv2'), ok(moduleAnswer(MODULE.lessons, { learners: people(2) })));
    await p.press('glance-module');
    await p.press('glance-module-dialog-option-lv1');
    server.hold = false;
    // The later request answers first, then the earlier one.
    await act(async () => {
      server.held.splice(0).reverse().forEach(go => go());
    });
    await settle();
    assert.equal(p.ids('glance-row-').length, 1);
    assert.equal(p.label('glance-module'), 'Module, Counting');
  });

  await check('the heading is the shared module chooser, with its list and its words', async () => {
    const p = await wide({ learners: LEARNERS });
    assert.equal(p.r.root.findByType(ModuleChoice).props.variant, 'heading');
    assert.equal(p.label('glance-module'), 'Module, Adding');
    await p.press('glance-module');
    assert.deepEqual(p.ids('glance-module-dialog-option-'), [
      'glance-module-dialog-option-lv1',
      'glance-module-dialog-option-lv2',
    ]);
    assert.ok(p.texts().includes(texts('en')('teacher.pick.chooseModule')));
  });

  await check('one module is a plain heading, not a button', async () => {
    begin();
    shell.wide = true;
    state.window = { width: 1280, height: 800, fontScale: 1 };
    serveClass([MODULES[0]]);
    serve(paths.overview(), ok({ ...overviewFor(people(1)), modules: [MODULES[0]] }));
    serve(paths.module('lv1'), ok(moduleAnswer(MODULE.lessons, { learners: people(1) })));
    const p = await page();
    assert.equal(p.host('glance-module').props.role, 'heading');
    assert.equal(p.textsIn('glance-module').join(), 'Counting');
  });

  await check('refreshing asks for the overview and the module; a failed module is noted', async () => {
    const p = await wide();
    server.requests.length = 0;
    serve(paths.module('lv2'), { network: true });
    await p.press('teacher-refresh');
    assert.ok(server.requests.includes(paths.overview()));
    assert.ok(server.requests.includes(paths.module('lv2')));
    assert.equal(p.has('teacher-saved-note'), true);
    assert.equal(p.has('glance-table'), true);
  });

  await check('Khmer: the table speaks Khmer', async () => {
    const p = await wide({ language: 'km', learners: LEARNERS, module: MODULE });
    const km = texts('km');
    assert.equal(
      said(p, cell('st4', 'ls1')),
      km('teacher.grid.cell', {
        name: 'Learner 4',
        lesson: km('screen.level.lessonChip', { n: 1 }),
        result: km('teacher.notTried'),
      }),
    );
  });
});
