/**
 * A teacher's page that cannot be drawn from what it was given takes only
 * itself away: the real route files of the six pages, with their real screens,
 * the app's reducers and data hooks, and something beside them standing for the
 * header, the menu and sign-out. An error nothing catches takes the whole tree
 * with it, that too.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import en from '../../../locales/en.json';

import {
  act,
  assert,
  begin,
  check,
  h,
  lesson,
  main,
  module_,
  moduleAnswer,
  ok,
  open,
  paths,
  person,
  quiz,
  quizAnswer,
  route,
  serve,
  server,
  settle,
  standing,
  store,
  answers,
  ASOF,
  titles,
  titleSet,
  went,
} from './support/scoresWorld';
import { extra as stand, real, services } from '../../../components/ui/__tests__/a11yHarness';
import { disk, Focus, reboot, release, written } from './support/teacherWorld';

/**
 * The window, as useNavShell tells it. Set before the screens are loaded, which
 * keep what they are given then.
 */
const nav = { wide: false, permanent: false };
services.useNavShell = () => ({
  usesTabletType: nav.wide,
  hasPermanentNav: nav.permanent,
});

stand['@/screens'] = {
  __esModule: true,
  MyClassScreen: real('../../../screens/Teacher/MyClassScreen'),
  LearnersScreen: real('../../../screens/Teacher/LearnersScreen'),
  LearnerScreen: real('../../../screens/Teacher/LearnerScreen'),
  ScoresScreen: real('../../../screens/Teacher/ScoresScreen'),
  QuizScoresScreen: real('../../../screens/Teacher/QuizScoresScreen'),
};

/** The space the phone keeps for its own bar at the top. */
const phone = { top: 0 };
stand['react-native-safe-area-context'] = {
  __esModule: true,
  useSafeAreaInsets: () => ({ top: phone.top, bottom: 0, left: 0, right: 0 }),
};

/** The message of a page that cannot be shown, which a test can make fail. */
const message = { fails: false, failsLater: false, tries: 0 };
const RealMessage = real('../ContentUnavailable');
stand['@/components/ui/ContentUnavailable'] = {
  __esModule: true,
  default: (props: any) => {
    const React = require('react');
    React.useEffect(() => {
      if (message.failsLater) {
        message.tries += 1;
        throw new Error('the message fails once it is on screen');
      }
    }, []);
    if (message.fails) {
      message.tries += 1;
      throw new Error('the message cannot be drawn');
    }
    return h(RealMessage, props);
  },
};

/** The offline banner's frame, which the other stand-ins pass straight through. */
const shared = require('@/components');
const Frame = (props: { children: import('react').ReactNode }) =>
  h('div', { 'data-testid': 'banner-frame' }, props.children);
stand['@/components'] = new Proxy(shared, {
  get: (target, name) => (name === 'OfflineBannerFrame' ? Frame : target[name]),
});

// The search field's glass is drawn with it.
stand['react-native-svg'] = {
  __esModule: true,
  default: (p: any) => h('svg', p, p.children),
  Circle: () => null,
  Line: () => null,
  Path: () => null,
};

// react-native-web's TextInput asks which element has the focus.
(globalThis as any).document ??= { activeElement: null };

const React = require('react');
const APP = '../../../../app/(app)/teacher';
const KEY = 'persist:teacherPages';
const Outside = () => h('button', { 'data-testid': 'sign-out' });

const overview = () => answers.overview('s1', [module_('lv1', 1, 'Counting')]);

/** Every request of the six pages, answered well. */
function serveAll() {
  serve(paths.classes, ok(answers.classes()));
  serve(paths.overview(), ok(overview()));
  serve(
    paths.module('lv1'),
    ok(moduleAnswer([lesson(1, 'Count to five', [quiz('a')])])),
  );
  serve('teacher/learners/st1', ok(answers.learner()));
  const second = answers.learner();
  second.learner = { ...second.learner, studentid: 'st2', firstname: 'Second' };
  serve('teacher/learners/st2', ok(second));
  const questions = quizAnswer(
    [standing({ lessonquizname: 'Count the dots', tried: 1 })],
    [person('st1', 'Testa')],
  );
  serve(paths.lesson('ls1'), ok(questions));
  serve(paths.moduleQuiz('lv1'), ok(questions));
}

const damaged = <T,>(data: T, damage: (data: any) => void): T => {
  damage(data);
  return data;
};

interface Page {
  name: string;
  route: string;
  params?: Record<string, string>;
  /** What the good page says. */
  says: string;
  /** The requests of a first visit. */
  asks: string[];
  /** The answer that is damaged, complete enough to be kept. */
  key: string;
  path: string;
  bad: () => unknown;
  detail?: boolean;
}

const PAGES: Page[] = [
  {
    name: 'My class',
    route: 'index',
    says: 'Quizzes passed',
    asks: [paths.classes, paths.overview()],
    key: 'overview/s1',
    path: paths.overview(),
    bad: () => damaged(overview(), d => (d.modules = [null])),
  },
  {
    name: 'Learners',
    route: 'learners/index',
    says: 'Testa',
    asks: [paths.classes, paths.overview()],
    key: 'overview/s1',
    path: paths.overview(),
    bad: () => damaged(overview(), d => (d.learners[0].firstname = { first: 'Testa' })),
  },
  {
    name: 'a learner',
    route: 'learners/[studentid]',
    params: { studentid: 'st1' },
    says: 'testa.k',
    asks: ['teacher/learners/st1'],
    key: 'learner/st1',
    path: 'teacher/learners/st1',
    bad: () => damaged(answers.learner(), d => (d.modules = [null])),
    detail: true,
  },
  {
    name: 'Scores',
    route: 'scores/index',
    says: 'Count to five',
    asks: [paths.classes, paths.overview(), paths.module('lv1')],
    key: 'module/s1/lv1',
    path: paths.module('lv1'),
    bad: () =>
      damaged(moduleAnswer([lesson(1, 'Count to five', [quiz('a')])]), d => {
        // Complete enough to be kept; it cannot be made into text.
        d.lessons[0].lessonid = { toString: 0, valueOf: 0 };
      }),
  },
  {
    name: 'a lesson’s scores',
    route: 'scores/[lessonid]',
    params: { lessonid: 'ls1' },
    says: 'Class 1A · 0 of 1 passed',
    asks: [paths.classes, paths.lesson('ls1')],
    key: 'lesson/s1/ls1',
    path: paths.lesson('ls1'),
    bad: () =>
      damaged(quizAnswer([standing({ tried: 1 })], []), d => (d.quizzes[0].questions = [null])),
    detail: true,
  },
  {
    name: 'a module quiz’s scores',
    route: 'scores/module/[levelid]',
    params: { levelid: 'lv1' },
    says: 'Class 1A · 0 of 1 passed',
    asks: [paths.classes, paths.moduleQuiz('lv1')],
    key: 'quiz/s1/lv1',
    path: paths.moduleQuiz('lv1'),
    bad: () =>
      damaged(quizAnswer([standing({ tried: 1 })], []), d => (d.quizzes[0].questions = [null])),
    detail: true,
  },
];

const byName = (name: string) => PAGES.find(p => p.name === name)!;

/** Whether the page under this is the one looked at. */
let looked = true;
const draw = (...pages: Array<[Page, boolean?]>) =>
  open(() =>
    h(
      React.Fragment,
      null,
      h(Outside),
      ...pages.map(([page, shown]) =>
        h(
          Focus.Provider,
          { key: page.route, value: shown ?? looked },
          h(require(`${APP}/${page.route}`).default),
        ),
      ),
    ),
  );

function start(page?: Page, look: 'kids' | 'corporate' = 'kids') {
  begin(look);
  looked = true;
  server.hold = false;
  serveAll();
  route.params = page?.params ?? {};
}

/** What a screen reader is told is a heading, outside the header bar. */
const headings = (p: Awaited<ReturnType<typeof open>>) =>
  p
    .all(props => props.role === 'heading')
    .flatMap(node => node.children.filter((c): c is string => typeof c === 'string'));

/** A server that keeps sending this; past a dozen it stops, so a loop ends. */
function badly(path: string, data: unknown) {
  let asked = 0;
  serve(path, () => {
    asked += 1;
    if (asked > 12) server.hold = true;
    return ok(data);
  });
}

const count = (path: string) => server.requests.filter(r => r === path).length;
const unavailable = 'teacher-unavailable';

/** Keep the damaged answer of `page`, as if it had come. */
function keep(page: Page) {
  const { TeacherPagesActions } = require('../../../redux/slices/TeacherPagesSlice');
  act(() => {
    store.dispatch(
      TeacherPagesActions.save({
        ownerId: 'teacher-1',
        key: page.key,
        data: page.bad(),
        savedAt: Date.now(),
      }),
    );
  });
}

/** Keep what `page` would have kept, with one answer damaged, and close the app. */
async function keptDamaged(page: Page) {
  const first = await draw([page]);
  assert.ok(first.texts().join("|").includes(page.says), `${page.name} first draws`);
  act(() => first.r.unmount());
  keep(page);
  await written();
  await reboot();
  assert.ok(disk.get(KEY)?.includes(ASOF), 'it is on the device');
  server.requests = [];
}

const quietly = async (run: () => Promise<void>) => {
  // React prints every error a boundary catches.
  const { error } = console;
  console.error = process.env.SHOW ? error : () => undefined;
  try {
    await run();
  } finally {
    console.error = error;
  }
};

const one = (name: string, run: () => Promise<void>) => check(name, () => quietly(run));

main(async () => {
  for (const page of PAGES) {
    await one(`${page.name}: a damaged answer from the device is forgotten and the page is asked for again`, async () => {
      start(page);
      await keptDamaged(page);
      server.hold = true;
      const p = await draw([page]);
      await written();
      assert.ok(p.has('sign-out'), 'what is outside the page stays');
      assert.ok(p.has('teacher-loading'), 'drawn again by itself, as a first visit');
      assert.ok(!p.has(unavailable));
      assert.ok(!disk.has(KEY), 'nothing kept on the device');
      for (let i = 0; i < page.asks.length; i += 1) {
        await release();
      }
      server.hold = false;
      await settle();
      assert.ok(p.texts().join('|').includes(page.says));
      for (const path of page.asks) assert.equal(count(path), 1, path);
      act(() => p.r.unmount());
    });
  }

  await one('a damaged list of classes from the device: the same', async () => {
    const page = byName('My class');
    start();
    await keptDamaged({
      ...page,
      key: 'classes',
      bad: () => damaged(answers.classes(), d => (d.classes = [null])),
    });
    server.hold = true;
    const p = await draw([page]);
    assert.ok(p.has('sign-out'));
    assert.ok(!p.has(unavailable));
    server.hold = false;
    await release();
    assert.ok(p.texts().includes(page.says));
    act(() => p.r.unmount());
  });

  for (const page of PAGES) {
    await one(`${page.name}: a fresh answer that cannot be drawn: it says so, asks once, and Retry asks again`, async () => {
      start(page);
      badly(page.path, page.bad());
      const p = await draw([page]);
      for (let i = 0; i < 3; i += 1) await p.rerender();
      await written();
      assert.ok(p.has('sign-out'), 'what is outside the page stays');
      assert.ok(p.has(unavailable));
      assert.ok(p.has(`${unavailable}-retry`));
      assert.equal(p.has(`${unavailable}-back`), !!page.detail, 'Back on a detail page');
      assert.equal(count(page.path), 1, 'asked once, not again and again');
      assert.ok(!disk.has(KEY), 'nothing kept on the device');

      // The same answer again: the same state, one request more.
      await p.press(`${unavailable}-retry`);
      await settle();
      assert.ok(p.has(unavailable));
      assert.equal(count(page.path), 2);

      serveAll();
      // What has been kept since, as by another page, is forgotten first.
      keep(page);
      await p.press(`${unavailable}-retry`);
      await settle();
      assert.ok(!p.has(unavailable));
      assert.ok(p.texts().join('|').includes(page.says));
      act(() => p.r.unmount());
    });
  }

  for (const [name, parent] of [
    ['a learner', '/teacher/learners'],
    ['a lesson’s scores', '/teacher/scores'],
    ['a module quiz’s scores', '/teacher/scores'],
  ]) {
    await one(`Back of ${name} that cannot be shown goes to its own parent`, async () => {
      const page = byName(name);
      start(page);
      badly(page.path, page.bad());
      const p = await draw([page]);
      await p.press(`${unavailable}-back`);
      assert.deepEqual(went, [parent]);
      act(() => p.r.unmount());
    });
  }

  await one('a page that cannot be shown keeps its offline banner: the frame is around it', async () => {
    for (const page of PAGES) {
      start(page);
      badly(page.path, page.bad());
      const p = await draw([page]);
      assert.ok(p.has(unavailable), page.name);
      assert.ok(p.has('banner-frame'), page.name);
      act(() => p.r.unmount());
    }
  });

  for (const look of ['corporate', 'kids'] as const) {
    for (const wide of [true, false]) {
      // As useNavShell: only the corporate design has a rail or a side menu.
      const permanent = wide && look === 'corporate';
      const where = `${look}, ${wide ? 'a wide window' : 'a phone'}`;
      await one(`${where}: the heading of a page that cannot be shown`, async () => {
        Object.assign(nav, { wide, permanent });
        try {
          const headed: Array<[string, string]> = [
            ['My class', look === 'corporate' ? 'My cohort' : 'My class'],
            ['Learners', 'Learners'],
            ['Scores', 'Scores'],
          ];
          for (const [name, heading] of headed) {
            const page = byName(name);
            start(page, look);
            badly(page.path, page.bad());
            const p = await draw([page]);
            assert.ok(p.has(unavailable), name);
            assert.deepEqual(headings(p), permanent ? [heading] : [], name);
            act(() => p.r.unmount());
          }
          // A detail page has a header bar, which is outside.
          for (const page of PAGES.filter(p => p.detail)) {
            start(page, look);
            badly(page.path, page.bad());
            const p = await draw([page]);
            assert.ok(p.has(unavailable), page.name);
            assert.deepEqual(headings(p), [], page.name);
            act(() => p.r.unmount());
          }
        } finally {
          Object.assign(nav, { wide: false, permanent: false });
        }
      });
    }
  }

  await one('with a connection, a page that cannot be shown does not ask for one', async () => {
    for (const page of PAGES) {
      start(page);
      badly(page.path, page.bad());
      const p = await draw([page]);
      assert.deepEqual(p.textsIn(`${unavailable}-message`), [en.screen.offline.unavailable]);
      act(() => p.r.unmount());
    }
  });

  await one('a kept damaged answer, then a damaged one from the server: drawn again once, not twice', async () => {
    const page = byName('a learner');
    start(page);
    await keptDamaged(page);
    badly(page.path, page.bad());
    const p = await draw([page]);
    for (let i = 0; i < 3; i += 1) await p.rerender();
    assert.ok(p.has(unavailable));
    assert.equal(count(page.path), 1);
    act(() => p.r.unmount());
  });

  await one('a page that failed tries again when it is looked at again: another learner', async () => {
    const page = byName('a learner');
    start(page);
    badly(page.path, page.bad());
    const p = await draw([page]);
    assert.ok(p.has(unavailable));
    looked = false;
    await p.rerender();
    assert.ok(p.has(unavailable), 'leaving it changes nothing');
    looked = true;
    route.params = { studentid: 'st2' };
    await p.rerender();
    assert.ok(!p.has(unavailable));
    assert.ok(p.texts().join('|').includes('st1') || p.has('teacher-learner'));
    assert.equal(count('teacher/learners/st2'), 1);
    assert.equal(count(page.path), 1, 'the failed one is not asked for');
    act(() => p.r.unmount());
  });

  await one('a page that fails as it is opened asks once more by itself, then waits for Retry', async () => {
    const [mine, learners] = [byName('My class'), byName('Learners')];
    start();
    // Learners draws this well: only the modules are wrong, and it reads none.
    badly(paths.overview(), mine.bad());
    let opened: Array<[Page, boolean?]> = [[learners]];
    const p = await open(() =>
      h(
        React.Fragment,
        null,
        ...opened.map(([page, shown]) =>
          h(
            Focus.Provider,
            { key: page.route, value: shown ?? true },
            h(require(`${APP}/${page.route}`).default),
          ),
        ),
      ),
    );
    assert.ok(p.texts().includes(learners.says));
    server.requests = [];
    opened = [[learners, false], [mine]];
    await p.rerender();
    for (let i = 0; i < 5; i += 1) await p.rerender();
    // It was looked at for the first time only after it had failed.
    assert.equal(count(paths.classes), 1, server.requests.join());
    assert.equal(count(paths.overview()), 1, server.requests.join());
    assert.equal(server.requests.length, 2, server.requests.join());
    assert.ok(p.has(`${unavailable}-retry`));
    act(() => p.r.unmount());
  });

  await one('two mounted pages that share an answer: no page asks again and again', async () => {
    const [mine, learners] = [byName('My class'), byName('Learners')];
    start();
    const bad = damaged(overview(), d => {
      d.modules = [null];
      d.learners[0].firstname = { first: 'Testa' };
    });
    badly(paths.overview(), bad);
    // My class is behind Learners.
    const p = await draw([mine, false], [learners]);
    assert.ok(p.has('sign-out'));
    // Each page fails once. The one behind fails first and has everything
    // forgotten, so the one looked at asks once more; then both stand.
    const asked = server.requests.length;
    for (let i = 0; i < 5; i += 1) await p.rerender();
    assert.equal(server.requests.length, asked, server.requests.join());
    assert.equal(count(paths.classes), 2);
    assert.equal(count(paths.overview()), 2);
    assert.equal(p.ids(`${unavailable}-retry`).length, 2);
    act(() => p.r.unmount());
  });

  await one('a hidden page that fails does not set the one looked at asking in a circle', async () => {
    const [mine, learners] = [byName('My class'), byName('Learners')];
    start();
    // Only My class reads the modules: Learners draws this well.
    badly(paths.overview(), mine.bad());
    const p = await draw([mine, false], [learners]);
    for (let i = 0; i < 5; i += 1) await p.rerender();
    assert.ok(p.texts().includes('Testa'), 'the page looked at is shown');
    // Once, and once more after the hidden one had everything forgotten.
    assert.equal(count(paths.overview()), 2);
    assert.equal(count(paths.classes), 2);
    assert.equal(p.ids(`${unavailable}-retry`).length, 1);
    act(() => p.r.unmount());
  });

  await one('a page that failed behind another tries again when it is first looked at', async () => {
    const [mine, learners] = [byName('My class'), byName('Learners')];
    start();
    badly(paths.overview(), mine.bad());
    let learnersShown = true;
    const p = await open(() =>
      h(
        React.Fragment,
        null,
        ...[mine, learners].map(page =>
          h(
            Focus.Provider,
            { key: page.route, value: (page === learners) === learnersShown },
            h(require(`${APP}/${page.route}`).default),
          ),
        ),
      ),
    );
    assert.equal(p.ids(`${unavailable}-retry`).length, 1);
    serveAll();
    learnersShown = false;
    await p.rerender();
    assert.equal(p.ids(`${unavailable}-retry`).length, 0);
    assert.ok(p.texts().includes(mine.says));
    act(() => p.r.unmount());
  });

  /** The navigator's header: outside the page, and it draws the title it was given. */
  const Header = () => {
    const title = React.useSyncExternalStore(
      (listener: () => void) => {
        titleSet.add(listener);
        return () => titleSet.delete(listener);
      },
      () => titles[titles.length - 1] ?? '',
    );
    return h('header', { 'data-testid': 'header-title' }, title);
  };
  const underHeader = (page: Page) =>
    open(() =>
      h(React.Fragment, null, h(Header), h(require(`${APP}/${page.route}`).default)),
    );
  const notAText = { first: 'Testa' };

  await one('a learner’s name that is not a text is no title, and the app stays', async () => {
    const page = byName('a learner');
    start(page);
    const answer = damaged(answers.learner(), d => {
      d.learner.firstname = '';
      d.learner.username = notAText;
    });
    serve(page.path, ok(answer));
    const p = await underHeader(page);
    assert.deepEqual(p.textsIn('header-title'), ['Learners']);
    assert.ok(!p.has(unavailable), 'the page itself draws');
    assert.ok(p.has('teacher-learner'));
    act(() => p.r.unmount());
  });

  await one('nor from the class that is kept, while the learner is asked for', async () => {
    const page = byName('a learner');
    start(page);
    const first = await draw([byName('My class')]);
    act(() => first.r.unmount());
    act(() => {
      const { TeacherPagesActions } = require('../../../redux/slices/TeacherPagesSlice');
      store.dispatch(
        TeacherPagesActions.save({
          ownerId: 'teacher-1',
          key: 'overview/s1',
          data: damaged(overview(), d => {
            d.learners[0].firstname = '';
            d.learners[0].username = notAText;
          }),
          savedAt: Date.now(),
        }),
      );
    });
    server.hold = true;
    const p = await underHeader(page);
    assert.deepEqual(p.textsIn('header-title'), ['Learners']);
    assert.ok(p.has('teacher-loading'));
    act(() => p.r.unmount());
  });

  await one('a name that is empty is no title either', async () => {
    const page = byName('a learner');
    start(page);
    const answer = damaged(answers.learner(), d => {
      d.learner.firstname = ' ';
      d.learner.username = '';
    });
    serve(page.path, ok(answer));
    const p = await underHeader(page);
    assert.deepEqual(p.textsIn('header-title'), ['Learners']);
    act(() => p.r.unmount());
  });

  await one('only a text goes to the navigator as the learner to open', async () => {
    start();
    const { openLearner } = require('../learners/openLearner');
    openLearner(notAText);
    openLearner('');
    assert.deepEqual(went, []);
    openLearner('st1');
    assert.deepEqual(went, [
      { pathname: '/teacher/learners/[studentid]', params: { studentid: 'st1' } },
    ]);
  });

  for (const page of [byName('Learners'), byName('a learner')]) {
    await one(`${page.name}: a message that cannot be drawn takes nothing else away, and coming back tries again`, async () => {
      start(page);
      badly(page.path, page.bad());
      message.fails = true;
      message.tries = 0;
      try {
        const p = await draw([page]);
        for (let i = 0; i < 3; i += 1) await p.rerender();
        assert.ok(p.has('sign-out'), 'what is outside the page stays');
        assert.ok(!p.has(unavailable));
        assert.ok(message.tries > 0 && message.tries <= 4, `${message.tries} tries`);
        const [tries, asked] = [message.tries, server.requests.length];
        await p.rerender();
        assert.deepEqual([message.tries, server.requests.length], [tries, asked]);

        message.fails = false;
        serveAll();
        looked = false;
        await p.rerender();
        looked = true;
        await p.rerender();
        assert.ok(p.texts().join('|').includes(page.says));
        act(() => p.r.unmount());
      } finally {
        message.fails = false;
      }
    });
  }

  // react-test-renderer's root is the old kind, as on a phone.
  await one('a page that fails as it is opened, under a message that fails once on screen: the app stays', async () => {
    start();
    const Boundary = require('../TeacherPageBoundary').default;
    const state = { drawn: 0 };
    // Whatever it is given, so that it fails again when it is drawn again.
    const Own = () => {
      state.drawn += 1;
      if (state.drawn > 0) throw new Error('cannot be drawn');
      return null;
    };
    message.failsLater = true;
    message.tries = 0;
    try {
      const p = await open(() =>
        h(React.Fragment, null, h(Outside), h(Boundary, { section: 'learners' }, h(Own))),
      );
      for (let i = 0; i < 3; i += 1) await p.rerender();
      assert.ok(p.has('sign-out'), 'what is outside the page stays');
      assert.ok(!p.has(unavailable));
      assert.ok(message.tries > 0 && message.tries <= 4, `${message.tries} tries`);
      const [tries, drawn] = [message.tries, state.drawn];
      await p.rerender();
      assert.deepEqual([message.tries, state.drawn], [tries, drawn]);
      act(() => p.r.unmount());
    } finally {
      message.failsLater = false;
    }
  });

  await one('a page that also fails while it is taken away: the message stays, with Retry', async () => {
    start();
    const Boundary = require('../TeacherPageBoundary').default;
    const state = { broken: false };
    const Own = () => {
      React.useLayoutEffect(
        () => () => {
          if (state.broken) throw new Error('cannot be taken away');
        },
        [],
      );
      if (state.broken) throw new Error('cannot be drawn');
      return h('div', { 'data-testid': 'page-itself' });
    };
    const p = await open(() =>
      h(React.Fragment, null, h(Outside), h(Boundary, { section: 'learners' }, h(Own))),
    );
    assert.ok(p.has('page-itself'));
    state.broken = true;
    await p.rerender();
    state.broken = false;
    assert.ok(p.has('sign-out'));
    assert.ok(p.has(unavailable));
    await p.press(`${unavailable}-retry`);
    assert.ok(p.has('page-itself'));
    act(() => p.r.unmount());
  });

  await one('the message of a failed page can be scrolled, on a detail page too', async () => {
    const { ScrollView } = require('react-native');
    for (const page of PAGES) {
      start(page);
      badly(page.path, page.bad());
      const p = await draw([page]);
      let node = p.host(unavailable).parent;
      while (node && node.type !== ScrollView) node = node.parent;
      assert.ok(node, page.name);
      act(() => p.r.unmount());
    }
  });

  // The three kinds of page the boundary stands around.
  const AROUND = [
    ['a page of the menu', { section: 'scores' }],
    ['a detail page', { parent: '/teacher/scores' }],
    ['a whole page', { parent: '/teacher/scores', wholePage: true }],
  ] as const;

  /** The boundary around a page that throws while `broken` says so. */
  const around = async (props: object, broken: { is: boolean }, shown: { is: boolean }) => {
    const Boundary = require('../TeacherPageBoundary').default;
    const Inside = () => {
      if (broken.is) throw new Error('the page cannot be drawn');
      return h('div', { 'data-testid': 'inside' });
    };
    return open(() =>
      h(Focus.Provider, { value: shown.is }, h(Boundary, props, h(Inside))),
    );
  };

  await one('a whole page is not tried once more by itself when it gets the focus', async () => {
    for (const [name, props] of AROUND) {
      start();
      const [broken, shown] = [{ is: true }, { is: false }];
      const p = await around(props, broken, shown);
      assert.ok(p.has(unavailable), name);
      broken.is = false;
      shown.is = true;
      await p.rerender();
      const whole = 'wholePage' in props;
      assert.deepEqual([p.has('inside'), p.has(unavailable)], [!whole, whole], name);
      act(() => p.r.unmount());
    }
  });

  await one('only a whole page leaves the phone’s own bar free above its message', async () => {
    for (const [name, props] of AROUND) {
      start();
      phone.top = 24;
      const p = await around(props, { is: true }, { is: true });
      assert.ok(p.has(unavailable), name);
      const free = p.all(
        x => parseFloat(String(Object.assign({}, ...[x.style].flat(9).filter(Boolean)).paddingTop)) === 24,
      );
      assert.equal(free.length, 'wholePage' in props ? 1 : 0, name);
      act(() => p.r.unmount());
      phone.top = 0;
    }
  });

  await one('only the teacher’s pages that show answers have the boundary', async () => {
    const root = path.join(__dirname, '../../../../app');
    const using = (readdirSync(root, { recursive: true }) as string[])
      .filter(file => /\.tsx$/.test(file))
      .filter(file => readFileSync(path.join(root, file), 'utf8').includes('TeacherPageBoundary'))
      .map(file => file.split(path.sep).join('/'))
      .sort();
    assert.deepEqual(
      using,
      // And the layout of the pages seen as a learner does (previewRules.tsx).
      [...PAGES.map(p => `(app)/teacher/${p.route}.tsx`), '(app)/teacher/preview/_layout.tsx'].sort(),
    );
  });
});
