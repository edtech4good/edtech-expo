/**
 * Learners: the four orders and the line that names them, the search, what a
 * row says, the field staying the same one while the list changes, a new class,
 * a long list and the empty one, in both designs.
 */
import { act, answered, assert, h, look as visit, show, start, t, world } from './support/pageWorld';
import { check, done, RN, state } from '../../../components/ui/__tests__/a11yHarness';
import type { TeacherOverviewLearner } from '../../../models/Teacher';
import { showEverybody } from '../learners/showEverybody';
import { answers, ASOF } from './support/answers';
import { inactive, learner, notStarted, stuck } from './support/learners';

const Screen = require('../LearnersScreen').default;
import TestRenderer from 'react-test-renderer';
import { asOfText } from '../logic/words';
const ProgressBar = require('../../../components/ui/ProgressBar').default;

const flat = (style: unknown): Record<string, any> =>
  Object.assign({}, ...[style].flat(9).filter(Boolean));
/** The View with this testID, and the View that holds it. */
function viewsOf(page: ReturnType<typeof show>, row: string, testID: string) {
  const host = page.r.root
    .findAll(n => n.type === RN.Pressable && n.props.testID === row)[0];
  const view = host.findAll(n => n.type === RN.View && n.props.testID === testID)[0];
  let parent = view.parent!;
  while (parent.type !== RN.View) parent = parent.parent!;
  return { host, view, parent };
}

const daysAgo = (days: number) => new Date(Date.parse(ASOF) - days * 86_400_000).toISOString();

const CLASS = [
  learner('', { studentid: 'id-new', username: 'mock.new', lessonsCompleted: 2 }),
  learner('Anna', { lessonsCompleted: 3, lastactive: daysAgo(1) }),
  learner('Bela', {
    lessonsCompleted: 2,
    lastactive: daysAgo(9),
    reasons: [inactive(9)],
  }),
  learner('Cara', { lessonsCompleted: 0, lessonsTotal: 0, lastactive: null }),
  learner('Dina', { lessonsCompleted: 4, reasons: [stuck(3), notStarted] }),
  learner('សុខា', { username: 'sokha.m', lessonsCompleted: 0, lastactive: null, reasons: [notStarted] }),
];

function overview(learners: TeacherOverviewLearner[]) {
  const data = answers.overview();
  data.learners = learners;
  data.totals.learners = learners.length;
  world.overview = answered(data);
}

const PREFIX = 'teacher-learner-';
const names = (rows: string[]) => rows.map(r => r.split(',')[0]);

const ORDERS: Array<[string, string | null, string[]]> = [
  ['name', null, ['mock.new', 'Anna', 'Bela', 'Cara', 'Dina', 'សុខា']],
  ['look', 'teacher.sort.lookFirst', ['Dina', 'Bela', 'សុខា', 'mock.new', 'Anna', 'Cara']],
  ['progress', 'teacher.sort.fewestFirst', ['សុខា', 'mock.new', 'Bela', 'Anna', 'Dina', 'Cara']],
  ['active', 'teacher.sort.longestFirst', ['Cara', 'សុខា', 'Bela', 'Anna', 'mock.new', 'Dina']],
];

for (const look of ['kids', 'corporate'] as const) {
  check(`${look}: each order, and the line that names it`, () => {
    start(look);
    overview(CLASS);
    const page = show(Screen);
    for (const [id, key, order] of ORDERS) {
      page.press(`teacher-sort-${id}`);
      assert.equal(world.sort, id);
      assert.deepEqual(names(page.rows(PREFIX)), order, id);
      assert.equal(
        page.text('teacher-learners-count'),
        key ? `6 learners · ${t(key)}` : '6 learners',
      );
    }
    page.close();
  });

  check(`${look}: sorted by "Needs a look" while nobody does, the line says so`, () => {
    start(look);
    overview([learner('Anna'), learner('Bela')]);
    world.sort = 'look';
    const page = show(Screen);
    assert.equal(page.text('teacher-learners-count'), `2 learners · ${t('teacher.look.none')}`);
    page.close();
  });

  check(`${look}: a row is one sentence; why is said only when sorted by it`, () => {
    start(look);
    overview(CLASS);
    const page = show(Screen);
    assert.equal(page.rows(PREFIX)[2], 'Bela, bela.u, last active 9 days ago, 2 of 4 lessons');
    assert.equal(page.rows(PREFIX)[3], `Cara, cara.u, never active, ${t('teacher.noLessons')}`);
    // No first name: the username stands for it, once.
    assert.equal(page.rows(PREFIX)[0], 'mock.new, last active today, 2 of 4 lessons');
    assert.ok(!page.texts().includes('Nothing for 9 days'));

    page.press('teacher-sort-look');
    const rows = page.rows(PREFIX);
    assert.equal(rows[0], 'Dina, dina.u, last active today, 4 of 4 lessons, Tried the Lesson 7 quiz 3 times, best 60%');
    assert.equal(rows[1], 'Bela, bela.u, last active 9 days ago, 2 of 4 lessons, Nothing for 9 days');
    assert.equal(rows[4], 'Anna, anna.u, last active yesterday, 3 of 4 lessons');
    assert.ok(page.texts().includes('Nothing for 9 days'));
    page.close();
  });

  check(`${look}: search by part of a name, by username, in Khmer and in capitals`, () => {
    start(look);
    overview(CLASS);
    const page = show(Screen);
    for (const [words, expected] of [
      ['nn', ['Anna']],
      ['.U', ['Anna', 'Bela', 'Cara', 'Dina']],
      ['mock.', ['mock.new']],
      ['ខា', ['សុខា']],
      ['  DIN ', ['Dina']],
    ] as Array<[string, string[]]>) {
      page.type(words);
      assert.deepEqual(names(page.rows(PREFIX)), expected, words);
      assert.equal(page.text('teacher-search-result'), t('teacher.countLearners', { count: expected.length }));
      // The line above counts the class, not what was found.
      assert.equal(page.text('teacher-learners-count'), '6 learners');
    }
    page.type('zz ');
    assert.deepEqual(page.rows(PREFIX), []);
    assert.equal(page.text('teacher-search-result'), t('teacher.learners.noMatch', { text: 'zz' }));
    page.type('');
    assert.equal(page.text('teacher-search-result'), '');
    assert.equal(page.rows(PREFIX).length, 6);
    page.close();
  });

  check(`${look}: a class without learners has the chooser and the sentence, nothing else`, () => {
    start(look);
    overview([]);
    const page = show(Screen);
    const key = look === 'kids' ? 'teacher.learners.emptyClass' : 'teacher.learners.emptyCohort';
    assert.equal(page.text('teacher-class-empty'), t(key));
    assert.equal(page.byId('class-choice').length, 1);
    for (const id of ['teacher-search', 'teacher-sort', 'teacher-learners-count']) {
      assert.equal(page.byId(id).length, 0, id);
    }
    page.close();
  });
}

check('the field is made once, whatever is typed or sorted', () => {
  start();
  overview(CLASS);
  const page = show(Screen);
  assert.equal(world.inputs, 1);
  for (const words of ['a', 'an', 'zzz', '']) page.type(words);
  page.press('teacher-sort-look');
  page.update();
  assert.equal(world.inputs, 1);
  page.close();
});

check('another class clears the search; the same class again keeps it', () => {
  start();
  overview(CLASS);
  const page = show(Screen);
  const value = () => page.hosts(p => p['data-testid'] === 'teacher-search')[0].props.value;
  page.type('anna');
  page.update();
  assert.equal(value(), 'anna');
  world.classId = 's2';
  page.update();
  assert.equal(value(), '');
  assert.equal(page.rows(PREFIX).length, 6);
  page.close();
});

check('asking for everybody clears the search', () => {
  start();
  overview(CLASS);
  const page = show(Screen);
  page.type('anna');
  act(() => showEverybody());
  assert.equal(page.rows(PREFIX).length, 6);
  page.close();
});

check('another order, another class and "See all" take a list that is shown to its top', () => {
  start();
  overview(CLASS);
  const page = show(Screen);
  const scrolledBy = (action: () => void) => {
    const before = world.scrolls;
    action();
    return world.scrolls > before;
  };
  assert.ok(scrolledBy(() => page.press('teacher-sort-look')), 'order');
  assert.ok(scrolledBy(() => {
    world.classId = 's2';
    page.update();
  }), 'class');
  assert.ok(scrolledBy(() => act(() => showEverybody())), 'See all');
  assert.ok(!scrolledBy(() => page.type('an')), 'typing');
  page.close();
});

check('a list that is not shown goes to its top when it is shown again', () => {
  start();
  overview(CLASS);
  world.sort = 'look';
  const page = show(Screen);
  const visitAndCount = (whileAway: () => void) => {
    visit.away();
    const before = world.scrolls;
    whileAway();
    assert.equal(world.scrolls, before, 'nothing while it cannot be seen');
    visit.back();
    return world.scrolls - before;
  };
  // "See all" when the order is "Needs a look" already.
  assert.equal(visitAndCount(() => act(() => showEverybody())), 1, 'See all');
  assert.equal(visitAndCount(() => {
    world.classId = 's2';
    page.update();
  }), 1, 'class');
  assert.equal(visitAndCount(() => {
    world.sort = 'name';
    page.update();
  }), 1, 'order');
  // Back from a learner: where it was, with the words still there.
  page.type('an');
  assert.equal(visitAndCount(() => page.update()), 0, 'nothing changed');
  assert.equal(page.hosts(p => p['data-testid'] === 'teacher-search')[0].props.value, 'an');
  page.close();
});

for (const look of ['kids', 'corporate'] as const) {
  for (const wide of [false, true]) {
    const shape = wide ? 'a wide row' : 'a phone\'s row';
    check(`${look}: ${shape} shows who, when, how far and, sorted by it, why`, () => {
      start(look);
      world.wide = wide;
      overview(CLASS);
      const page = show(Screen);
      const shown = () => page.shown(`${PREFIX}id-Bela`);
      for (const text of ['Bela', 'bela.u', '2 of 4 lessons', t('teacher.when.daysAgo', { count: 9 })]) {
        assert.ok(shown().includes(text), text);
      }
      assert.ok(!shown().includes('Nothing for 9 days'));
      page.press('teacher-sort-look');
      assert.ok(shown().includes('Nothing for 9 days'));
      const { host, parent } = viewsOf(page, `${PREFIX}id-Bela`, 'teacher-learner-lessons');
      assert.equal(host.findAll(n => n.type === ProgressBar)[0].props.progress, 0.5);
      // The learner's share: 3 of 4.
      const anna = viewsOf(page, `${PREFIX}id-Anna`, 'teacher-learner-lessons').host;
      assert.equal(anna.findAll(n => n.type === ProgressBar)[0].props.progress, 0.75);
      // One line of columns, or the bar and its text on a line of their own.
      assert.equal(flat(parent.props.style).flexDirection, 'row');
      assert.equal(flat(parent.props.style).flexWrap, wide ? undefined : 'wrap');
      page.close();
    });

    check(`${look}: ${shape} has its lessons as wide as the list's widest, whatever is searched for`, () => {
      start(look);
      world.wide = wide;
      overview(CLASS);
      const page = show(Screen);
      const widest = () =>
        page.r.root
          .findAll(n => n.type === RN.View && n.props.testID === 'teacher-learner-lessons')
          .map(view => {
            assert.equal(flat(view.props.style).flexShrink, 0);
            assert.equal(flat(view.props.style).flex, undefined);
            const [own, unseen] = view.findAll(n => n.type === RN.Text);
            assert.equal(unseen.props['aria-hidden'], true);
            assert.equal(flat(unseen.props.style).height, 0, 'takes a width, and no height');
            const lines = String(unseen.props.children).split('\n');
            assert.ok(lines.includes(String(own.props.children)));
            return lines.join('|');
          });
      const all = `2 of 4 lessons|3 of 4 lessons|${t('teacher.noLessons')}|4 of 4 lessons|0 of 4 lessons`;
      assert.deepEqual(new Set(widest()), new Set([all]));
      page.type('anna');
      page.update();
      assert.deepEqual(widest(), [all]);
      page.close();
    });
  }
}

check('the first tap on a learner with the keyboard open opens the learner', () => {
  start();
  overview(CLASS);
  const page = show(Screen);
  const list = page.r.root.findAll(n => Array.isArray(n.props.data) && !!n.props.renderItem)[0];
  assert.equal(list.props.keyboardShouldPersistTaps, 'handled');
  page.close();
});

check('pulling the list down asks again', () => {
  start();
  overview(CLASS);
  let asked = 0;
  Object.assign(world.overview, {
    refresh: () => {
      asked += 1;
      return new Promise<void>(() => undefined);
    },
  });
  const page = show(Screen);
  const control = () => page.r.root.findAll(n => n.type === RN.RefreshControl)[0];
  assert.equal(control().props.refreshing, false);
  act(() => control().props.onRefresh());
  assert.equal(asked, 1);
  assert.equal(control().props.refreshing, true);
  page.close();
});

check('a Khmer first name on an English page is set in Khmer type', () => {
  start();
  overview(CLASS);
  const page = show(Screen);
  const family = (name: string) =>
    flat(page.r.root.findAll(n => n.type === RN.Text && n.props.children === name)[0].props.style)
      .fontFamily;
  assert.equal(family('សុខា'), 'font-km');
  assert.equal(family('Anna'), 'font');
  page.close();
});

check('with the system\'s text at 1.5 times or more, a wide window has the phone\'s rows', () => {
  const held = state.window;
  for (const width of [768, 1280]) {
    for (const [fontScale, oneLine] of [[1, true], [1.3, true], [1.5, false], [2, false]] as const) {
      start();
      world.wide = true;
      state.window = { width, height: 800, fontScale };
      overview(CLASS);
      const page = show(Screen);
      const { parent } = viewsOf(page, `${PREFIX}id-Anna`, 'teacher-learner-lessons');
      assert.equal(flat(parent.props.style).flexWrap, oneLine ? undefined : 'wrap', `${width} at ${fontScale}`);
      page.close();
    }
  }
  state.window = held;
});

check('whether anybody needs a look is asked of the whole class, not of what was found', () => {
  start();
  overview([learner('Anna'), learner('Bela', { reasons: [inactive(9)] })]);
  world.sort = 'look';
  const page = show(Screen);
  page.type('anna');
  assert.deepEqual(names(page.rows(PREFIX)), ['Anna']);
  assert.equal(page.text('teacher-learners-count'), `2 learners · ${t('teacher.sort.lookFirst')}`);
  page.close();
});

check('a row opens that learner', () => {
  start();
  overview(CLASS);
  const page = show(Screen);
  page.press(`${PREFIX}id-Anna`);
  assert.deepEqual(world.went, [
    { pathname: '/teacher/learners/[studentid]', params: { studentid: 'id-Anna' } },
  ]);
  page.close();
});

check('two hundred learners: all are listed, only the first are drawn', () => {
  start('corporate');
  overview(Array.from({ length: 200 }, (_, i) => learner(`L${i}`)));
  const page = show(Screen);
  const list = page.r.root.findAll(n => Array.isArray(n.props.data) && !!n.props.renderItem)[0];
  assert.equal(list.props.data.length, 200);
  const drawn = page.rows(PREFIX).length;
  assert.ok(drawn > 0 && drawn < 40, String(drawn));
  assert.equal(page.text('teacher-learners-count'), '200 learners');
  page.type('l199');
  assert.deepEqual(names(page.rows(PREFIX)), ['L199']);
  page.close();
});

check('Khmer: the order line, the times and the field are in Khmer', () => {
  start('kids', 'km');
  overview(CLASS);
  world.sort = 'progress';
  const page = show(Screen);
  assert.equal(
    page.text('teacher-learners-count'),
    `${t('teacher.countLearners', { count: 6 })} · ${t('teacher.sort.fewestFirst')}`,
  );
  assert.ok(page.texts().includes(t('teacher.when.yesterday')));
  assert.equal(page.hosts(p => p['data-testid'] === 'teacher-search')[0].props['aria-label'], t('teacher.learners.search'));
  page.close();
});

check('loading, nothing to show, a kept answer and no classes', () => {
  start();
  world.overview = answered(undefined, { loading: true });
  let page = show(Screen);
  assert.equal(page.byId('teacher-loading').length, 1);
  assert.ok(page.inside('teacher-loading') > 10, String(page.inside('teacher-loading')));
  assert.equal(page.byId('teacher-search').length, 0);
  page.close();

  world.overview = answered(undefined, { unavailable: 'unavailable' });
  page = show(Screen);
  assert.equal(page.byId('teacher-unavailable').length, 1);
  assert.equal(page.byId('class-choice').length, 1);
  page.close();

  overview(CLASS);
  Object.assign(world.overview, { stale: true });
  page = show(Screen);
  assert.equal(page.byId('teacher-saved-note').length, 1);
  assert.equal(page.rows(PREFIX).length, 6);
  page.close();

  world.classes = [];
  world.overview = answered(undefined);
  page = show(Screen);
  assert.equal(page.text('teacher-no-classes'), t('teacher.noClasses'));
  assert.equal(page.byId('teacher-search').length, 0);
  page.close();
});

for (const look of ['kids', 'corporate'] as const) {
  check(`${look}: "No learner matches" is there to see, and is announced`, () => {
    start(look);
    overview(CLASS);
    const page = show(Screen);
    const line = () =>
      page.r.root.findAll(n => n.type === RN.Text && n.props.testID === 'teacher-search-result')[0];
    const unseen = () => flat(line().props.style).opacity === 0;
    page.type('anna');
    assert.ok(unseen(), 'how many were found is only heard');
    page.type('zz');
    assert.ok(!unseen());
    assert.equal(line().props.accessibilityLiveRegion, 'polite');
    page.close();
  });

  check(`${look}: the page ends with when the answer was made`, () => {
    start(look);
    overview(CLASS);
    const page = show(Screen);
    const said = page.shown('teacher-as-of').join(' ');
    assert.equal(said, asOfText(ASOF, new Date(ASOF), t, 'en'));
    assert.ok(said.length > 0);
    page.close();
  });

  check(`${look}: "today" becomes "yesterday" when midnight passes, and not before`, () => {
    start(look);
    const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 30);
    overview([learner('Anna', { lastactive: at(26, 12).toISOString() })]);
    Object.assign(world.overview, { now: at(26, 13) });
    const page = show(Screen);
    const says = (word: string) => page.shown(`${PREFIX}id-Anna`).includes(t(`teacher.when.${word}`));
    assert.ok(says('today'));
    Object.assign(world.overview, { now: at(26, 23) });
    page.update();
    assert.ok(says('today'));
    Object.assign(world.overview, { now: at(27, 0) });
    page.update();
    assert.ok(says('yesterday'));
    page.close();
  });
}

check('the day is held still while it is the same day', () => {
  const useDay = require('../learners/useDay').default;
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour);
  const seen: Date[] = [];
  const Held = ({ now }: { now: Date }) => {
    seen.push(useDay(now));
    return null;
  };
  let r: any;
  act(() => {
    r = TestRenderer.create(h(Held, { now: at(26, 9) }));
  });
  act(() => r.update(h(Held, { now: at(26, 23) })));
  act(() => r.update(h(Held, { now: at(27, 0) })));
  assert.equal(seen[1], seen[0]);
  assert.equal(seen[2].getDate(), 27);
  act(() => r.unmount());
});

check('in a browser one live region says what was found, and no announcer beside it', () => {
  start();
  overview(CLASS);
  const page = show(Screen);
  page.type('anna');
  assert.equal(page.byId('announcer-region').length, 0);
  const live = page.hosts(p => p['aria-live'] === 'polite');
  assert.deepEqual(live.map(n => n.props['data-testid']), ['teacher-search-result']);
  page.close();
});

done();
