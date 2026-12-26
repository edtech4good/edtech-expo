/**
 * My class: its three numbers as shown and as spoken, who needs a look and why,
 * what the last days brought, what each press opens, and the page's states, in
 * both designs and both languages.
 */
import { act, answered, assert, show, start, t, world } from './support/pageWorld';
import { check, done, state } from '../../../components/ui/__tests__/a11yHarness';
import type { TeacherOverviewLearner } from '../../../models/Teacher';
import { answers, ASOF } from './support/answers';
import { inactive, learner, notStarted, stuck } from './support/learners';

const Screen = require('../MyClassScreen').default;
const { onShowEverybody } = require('../learners/showEverybody');

function overview(
  totals: Partial<ReturnType<typeof answers.overview>['totals']> = {},
  learners: TeacherOverviewLearner[] = [],
  recent: Partial<ReturnType<typeof answers.overview>['recent']> = {},
) {
  const data = answers.overview();
  Object.assign(data.totals, totals);
  Object.assign(data.recent, recent);
  data.learners = learners;
  world.overview = answered(data);
}

const daysAgo = (days: number) => new Date(Date.parse(ASOF) - days * 86_400_000).toISOString();

/** Eight who need a look, in the order the answer brings them: by name. */
const EIGHT = [
  learner('Anna', { reasons: [notStarted] }),
  learner('Bela', { reasons: [inactive(9)], lastactive: daysAgo(9) }),
  learner('Cara', { reasons: [stuck(3), inactive(15)], lastactive: daysAgo(15) }),
  learner('Dina', { reasons: [stuck(5)] }),
  learner('Elle', { reasons: [inactive(40)], lastactive: daysAgo(40) }),
  learner('Fina', { reasons: [notStarted] }),
  learner('Gita', { reasons: [stuck(4)] }),
  learner('Hana', { reasons: [notStarted] }),
];
const ORDER = ['Dina', 'Gita', 'Cara', 'Elle', 'Bela', 'Anna', 'Fina', 'Hana'];
const lookNames = (rows: string[]) => rows.map(r => r.split(',')[0]);

for (const look of ['kids', 'corporate'] as const) {
  check(`${look}: the three numbers are shown, and each is one spoken sentence`, () => {
    start(look);
    overview({ learners: 24, active: 19, lessonsCompleted: 135, lessonsTotal: 276 });
    const page = show(Screen);
    const said = page.texts();
    for (const sentence of [
      '24 learners',
      '19 active in the last 7 days',
      '49% of the lessons done',
    ]) {
      assert.ok(said.includes(sentence), sentence);
    }
    assert.ok(said.includes('24') && said.includes('19') && said.includes('49%'));
    page.close();
  });

  check(`${look}: one learner is singular`, () => {
    start(look);
    overview({ learners: 1 }, [learner('Anna')]);
    const page = show(Screen);
    assert.ok(page.texts().includes('1 learner'));
    page.close();
  });

  check(`${look}: with no lessons to do the share is a dash, said in words`, () => {
    start(look);
    overview({ learners: 2, lessonsCompleted: 0, lessonsTotal: 0 }, [learner('Anna')]);
    const page = show(Screen);
    assert.ok(page.texts().includes('–'));
    assert.ok(page.texts().includes(t('teacher.noLessons')));
    assert.ok(!page.texts().some(s => s.includes('NaN') || s === '0%'));
    page.close();
  });

  check(`${look}: a class without learners has the chooser and the sentence, nothing else`, () => {
    start(look);
    overview({ learners: 0, active: 0, lessonsCompleted: 0, lessonsTotal: 0 });
    const page = show(Screen);
    const key = look === 'kids' ? 'teacher.learners.emptyClass' : 'teacher.learners.emptyCohort';
    assert.equal(page.text('teacher-class-empty'), t(key));
    assert.equal(page.byId('class-choice').length, 1);
    for (const id of ['teacher-class-stats', 'teacher-look', 'teacher-recent']) {
      assert.equal(page.byId(id).length, 0, id);
    }
    page.close();
  });

  check(`${look}: nobody needing a look is one card saying so, without "See all"`, () => {
    start(look);
    overview({ learners: 1 }, [learner('Anna')]);
    const page = show(Screen);
    assert.ok(page.texts().includes(t('teacher.look.none')));
    assert.deepEqual(page.rows('teacher-look-'), []);
    assert.ok(!page.texts().some(s => s.startsWith('See all')));
    page.close();
  });

  for (const count of [1, 3, 4, 8]) {
    check(`${look}: ${count} needing a look: at most three rows, "See all" above three`, () => {
      start(look);
      overview({ learners: count }, EIGHT.slice(0, count));
      const page = show(Screen);
      assert.equal(page.rows('teacher-look-').length, Math.min(3, count));
      assert.equal(page.texts().includes(`See all ${count}`), count > 3);
      page.close();
    });
  }

  check(`${look}: the stuck come first, then the inactive, then the others; first reason only`, () => {
    start(look);
    overview({ learners: 8 }, EIGHT);
    let page = show(Screen);
    const rows = page.rows('teacher-look-');
    assert.deepEqual(lookNames(rows), ORDER.slice(0, 3));
    assert.equal(rows[2], 'Cara, Tried the Lesson 7 quiz 3 times, best 60%');
    page.close();

    overview({ learners: 2 }, [EIGHT[0], EIGHT[4]]);
    page = show(Screen);
    assert.deepEqual(page.rows('teacher-look-'), [
      'Elle, Nothing for 40 days',
      'Anna, Has not started',
    ]);
    page.close();
  });
}

check('a wide window lists three beside the table, with "See all"', () => {
  start();
  world.wide = true;
  overview({ learners: 8 }, EIGHT);
  const page = show(Screen);
  assert.equal(page.rows('teacher-look-').length, 3);
  assert.ok(page.texts().includes('See all 8'));
  page.close();
});

check('the last days: three rows, and certificates only when there are any', () => {
  start();
  overview({}, [learner('Anna')], { certificates: 0 });
  let page = show(Screen);
  assert.ok(page.texts().includes('Last 7 days'));
  assert.ok(page.texts().includes('Lessons finished, 31'));
  assert.ok(page.texts().includes('Quizzes passed, 12'));
  assert.ok(page.texts().includes('Awards earned, 2'));
  assert.equal(page.byId('teacher-recent-certificates').length, 0);
  page.close();

  overview({}, [learner('Anna')], { certificates: 1 });
  page = show(Screen);
  assert.ok(page.texts().includes('Certificates issued, 1'));
  page.close();
});

check('a row opens that learner', () => {
  start();
  overview({ learners: 8 }, EIGHT);
  const page = show(Screen);
  page.press('teacher-look-id-Dina');
  assert.deepEqual(world.went, [
    { pathname: '/teacher/learners/[studentid]', params: { studentid: 'id-Dina' } },
  ]);
  assert.deepEqual(world.dispatched, []);
  page.close();
});

check('"See all" sorts by who needs a look and opens Learners', () => {
  start();
  overview({ learners: 8 }, EIGHT);
  const page = show(Screen);
  const link = page.hosts(p => p['aria-label'] === 'See all 8');
  assert.equal(link.length, 1);
  const node = page.r.root.findAll(
    n => n.props.accessibilityLabel === 'See all 8' && typeof n.props.onPress === 'function',
  )[0];
  act(() => node.props.onPress({}));
  assert.equal(world.sort, 'look');
  assert.deepEqual(world.went, ['/teacher/learners']);
  page.close();
});

check('Khmer: the numbers, the reasons and the headings are in Khmer', () => {
  start('corporate', 'km');
  overview({ learners: 24, active: 19 }, EIGHT);
  const page = show(Screen);
  const said = page.texts();
  assert.ok(said.includes(t('teacher.look.title')));
  assert.ok(said.includes(`19 ${t('teacher.stat.active', { days: 7 })}`));
  assert.ok(page.rows('teacher-look-')[0].includes(t('teacher.reason.stuckLesson', { n: 7, count: 5, best: 60 })));
  assert.ok(/[\u1780-\u17FF]/.test(t('teacher.look.title')));
  page.close();
});

check('loading is blocks spoken as one "Loading"', () => {
  start();
  world.overview = answered(undefined, { loading: true });
  const page = show(Screen);
  assert.equal(page.byId('teacher-loading').length, 1);
  assert.ok(page.texts().includes(t('teacher.loading')));
  page.close();
});

for (const look of ['kids', 'corporate'] as const) {
  const STATS = ['teacher-stat-learners', 'teacher-stat-active', 'teacher-stat-done'];

  check(`${look}: while a class loads, one chooser, and grey cards where the numbers will stand`, () => {
    start(look);
    world.overview = answered(undefined, { loading: true });
    const page = show(Screen);
    assert.equal(page.byId('class-choice').length, 1);
    // They are above the blocks, where the numbers stay; nothing reads them.
    for (const id of STATS) assert.equal(page.byId(id).length, 1, id);
    assert.equal(
      page.hosts(p => p['data-testid'] === 'teacher-loading')[0]
        .findAll(n => n.props['data-testid'] === 'teacher-class-stats').length,
      0,
    );
    assert.ok(page.hosts(p => p['data-testid'] === STATS[0])[0].props['aria-hidden']);
    assert.ok(page.inside('teacher-class-blocks') > 6);
    assert.equal(page.byId('teacher-blocks-table').length, 0);
    page.close();
  });

  check(`${look}: while the classes load, the blocks have the chooser's place and the numbers'`, () => {
    start(look);
    world.classes = [];
    world.classesLoaded = false;
    world.overview = answered(undefined, { loading: true });
    const page = show(Screen);
    assert.equal(page.byId('class-choice').length, 0);
    const blocks = page.hosts(p => p['data-testid'] === 'teacher-class-blocks')[0];
    for (const id of STATS) {
      assert.equal(blocks.findAll(n => typeof n.type === 'string' && n.props['data-testid'] === id).length, 1, id);
    }
    page.close();
  });

  check(`${look}: a wide window's blocks have the table's too, the lists under or beside it`, () => {
    for (const [width, side] of [[820, 'below'], [1280, 'side']] as const) {
      start(look);
      world.wide = true;
      world.overview = answered(undefined, { loading: true });
      state.window = { width, height: 800 };
      const page = show(Screen);
      assert.equal(page.byId('teacher-blocks-table').length, 1);
      assert.equal(page.byId(`teacher-blocks-${side}`).length, 1, side);
      page.close();
    }
    state.window = undefined;
  });
}

check('nothing grey stands for numbers that will not come', () => {
  start();
  world.overview = answered(undefined, { unavailable: 'unavailable' });
  const page = show(Screen);
  assert.equal(page.byId('teacher-stat-learners').length, 0);
  page.close();
});

check('with nothing to show it says why, and keeps the chooser', () => {
  start();
  world.overview = answered(undefined, { unavailable: 'needsConnection' });
  const page = show(Screen);
  assert.equal(page.byId('teacher-unavailable').length, 1);
  assert.equal(page.byId('teacher-unavailable-retry').length, 1);
  assert.equal(page.byId('class-choice').length, 1);
  page.close();
});

for (const look of ['kids', 'corporate'] as const) {
  check(`${look}: a first name two learners of the class share is followed by the username`, () => {
    start(look);
    // The namesake needs no look: the whole class tells the two apart.
    overview({ learners: 3 }, [
      learner('Anna', { username: 'anna.k', reasons: [notStarted] }),
      learner('Anna', { studentid: 'id-other', username: 'anna.s' }),
      learner('Bela', { reasons: [notStarted] }),
    ]);
    const page = show(Screen);
    const reason = t('teacher.reason.notStarted');
    assert.deepEqual(page.rows('teacher-look-'), [`Anna, anna.k, ${reason}`, `Bela, ${reason}`]);
    const shown = page.texts();
    assert.ok(shown.includes('anna.k'));
    assert.ok(!shown.includes('bela.u') && !shown.includes('anna.s'));
    page.close();
  });
}

check('a kept answer that could not be asked for again stays, under a note', () => {
  start();
  overview({ learners: 1 }, [learner('Anna')]);
  Object.assign(world.overview, { stale: true });
  const page = show(Screen);
  assert.equal(page.byId('teacher-saved-note').length, 1);
  assert.equal(page.byId('teacher-look').length, 1);
  page.close();
});

for (const look of ['kids', 'corporate'] as const) {
  check(`${look}: a school without classes says so`, () => {
    start(look);
    world.classes = [];
    world.overview = answered(undefined);
    const page = show(Screen);
    const key = look === 'kids' ? 'teacher.noClasses' : 'teacher.noCohorts';
    assert.equal(page.text('teacher-no-classes'), t(key));
    assert.equal(page.byId('class-choice').length, 0);
    page.close();
  });
}

for (const look of ['kids', 'corporate'] as const) {
  check(`${look}: each learner who needs a look is shown with the name and the reason`, () => {
    start(look);
    overview({ learners: 8 }, EIGHT);
    const page = show(Screen);
    assert.deepEqual(page.shown('teacher-look-id-Dina'), [
      'DI',
      'Dina',
      t('teacher.reason.stuckLesson', { n: 7, count: 5, best: 60 }),
    ]);
    assert.ok(page.shown('teacher-look-id-Cara').includes('Cara'));
    page.close();
  });

  check(`${look}: each of the last days' rows shows its words and its number`, () => {
    start(look);
    overview({}, [learner('Anna')], { certificates: 4 });
    const page = show(Screen);
    for (const [key, number] of [['lessons', '31'], ['quizzes', '12'], ['awards', '2'], ['certificates', '4']]) {
      assert.deepEqual(page.shown(`teacher-recent-${key}`), [t(`teacher.recent.${key}`), number], key);
    }
    page.close();
  });

  check(`${look}: the page is called after what the design calls a class`, () => {
    start(look);
    world.rail = true;
    overview({ learners: 1 }, [learner('Anna')]);
    const page = show(Screen);
    const [title, other] = look === 'kids'
      ? ['teacher.nav.class', 'teacher.nav.cohort']
      : ['teacher.nav.cohort', 'teacher.nav.class'];
    assert.ok(page.texts().includes(t(title)));
    assert.ok(!page.texts().includes(t(other)));
    page.close();
  });
}

check('"See all" also asks for everybody, so that no searched word hides them', () => {
  start();
  overview({ learners: 8 }, EIGHT);
  const page = show(Screen);
  let asked = 0;
  const stop = onShowEverybody(() => (asked += 1));
  const node = page.r.root.findAll(
    n => n.props.accessibilityLabel === 'See all 8' && typeof n.props.onPress === 'function',
  )[0];
  act(() => node.props.onPress({}));
  assert.equal(asked, 1);
  stop();
  page.close();
});

done();
