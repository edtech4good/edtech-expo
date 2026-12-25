/**
 * The "nothing saved and no way to get it" state on the screens a learner
 * drills through, rendered: Home (curricula) with no way back (Home has no
 * screen before it), the grade, module and lesson-list screens and the lesson's
 * activities screen with a working back button, in the corporate and the kids
 * themes. The message shows only when the hook says the list is unavailable
 * (never while it loads, never over a list that has rows), reads the
 * `screen.offline.<reason>` string for the reason, is announced politely, and
 * the back button goes back, or Home when there is nothing to go back to.
 *
 * Renders the REAL screens and the REAL ContentUnavailable over
 * react-native-web (see ./a11yHarness.ts), with only the data hooks, router and
 * store stood in for.
 *
 * Plain script run by `tsx` (package.json `test:offlinelists`). Exits non-zero
 * on the first failure.
 */
import { act, assert, check, done, extra, h, render, services, state } from './a11yHarness';
import type { ReactTestRenderer } from './a11yHarness';
import React from 'react';

// Every picture under its own name: a file as an <img>, a drawing of the app as an <svg>.
extra['@/assets'] = {
  __esModule: true,
  Images: new Proxy({}, { get: (_, name) => ({ uri: String(name) }) }),
  Drawings: { NeedsConnection: (p: any) => h('svg', { ...p, id: 'NeedsConnection' }) },
};

type Reason = null | 'needsConnection' | 'unavailable';
const world = {
  reason: null as Reason,
  canGoBack: true,
  back: 0,
  replaced: [] as unknown[],
  rows: false,
  fetched: 0,
  height: 800,
};

// The harness fixes the window at 390 x 800; a low one (a phone on its side) is
// tried too.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const Module = require('node:module');
const load = Module._load;
Module._load = function (request: string, ...rest: unknown[]) {
  const loaded = load.call(this, request, ...rest);
  if (request === 'react-native')
    return new Proxy(loaded, {
      get: (t, k) => (k === 'useWindowDimensions' ? () => ({ width: 390, height: world.height }) : t[k]),
    });
  return loaded;
};

// Every list hook: nothing to show unless `rows`, and the reason the test sets.
const none = () => ({
  fetch: () => {
    world.fetched += 1;
  },
  clear: () => undefined, isFetching: false,
});
services.useSubject = () => ({
  ...none(),
  subjects: world.rows ? [{ curriculumid: 'c1', curriculumname: 'Curriculum' }] : [],
  selectSubject: async () => undefined,
  unavailable: world.reason,
});
services.useCourse = () => ({
  ...none(),
  courses: world.rows ? [{ gradeid: 'g1', gradename: 'Grade' }] : [],
  selectCourse: async () => undefined,
  unavailable: world.reason,
});
services.useUnit = () => ({
  ...none(),
  units: world.rows ? [{ levelid: 'lv1', levelname: 'Module' }] : [],
  selectUnit: async () => undefined,
  unavailable: world.reason,
});
services.useLevel = () => ({
  ...none(),
  selectLesson: async () => undefined,
  lessons: [],
  level: null,
  lessonsLoadedFor: undefined,
  unavailable: world.reason,
});
services.useLesson = () => ({
  ...none(),
  selectModule: async () => undefined,
  lesson: world.rows
    ? { lessonid: 'ls1', lessonname: 'Lesson', lessonlearnings: [], lessonpractices: [], lessonquizzes: [] }
    : undefined,
  unavailable: world.reason,
});
services.useActivityProgress = () => ({ statusFor: () => 'todo', questionCountFor: () => 0, unsyncedFor: () => false });
services.useLevelSteps = () => ({ stepsFor: () => undefined, lessonQuizUnsyncedFor: () => false, moduleQuiz: null });

const focusListeners = new Set<() => void>();
const fireFocus = () => act(() => focusListeners.forEach(f => f()));
const base = extra['expo-router'] as any;
extra['expo-router'] = {
  ...base,
  router: {
    navigate: () => undefined,
    back: () => {
      world.back += 1;
    },
    replace: (to: unknown) => world.replaced.push(to),
  },
  // Runs the callback on mount (the first focus) and again whenever the test calls
  // `fireFocus()` (the screen regaining focus), as the router does.
  useFocusEffect: (cb: () => unknown) => {
    React.useEffect(() => {
      let off = cb();
      const again = () => {
        if (typeof off === 'function') (off as () => void)();
        off = cb();
      };
      focusListeners.add(again);
      return () => {
        focusListeners.delete(again);
        if (typeof off === 'function') (off as () => void)();
      };
    }, []);
  },
  useLocalSearchParams: () => ({ lessonid: 'ls1', levelid: 'L1', curriculumid: 'c1', gradeid: 'g1' }),
  useNavigation: () => ({
    setOptions: () => undefined,
    addListener: () => () => undefined,
    canGoBack: () => world.canGoBack,
  }),
};
extra['@/redux/slices'] = {
  ...(extra['@/redux/slices'] as object),
  getSelectedLesson: () => ({ lessonid: 'ls1' }),
  getSelectedCourse: () => ({ gradeid: 'g1' }),
  getSelectedSubject: () => ({ curriculumid: 'c1' }),
};
// The harness's button stand-in keeps every prop, so the test can read testID, label and onPress.
extra['@/components/ui'] = {
  ...(extra['@/components/ui'] as object),
  AppButton: (p: any) => h('appbutton', p),
};

const SCREENS: Array<[string, string, boolean]> = [
  ['Home (curricula)', '../../../screens/SubjectSelection/SubjectSelectionScreen', false],
  ['grades', '../../../screens/CourseSelection/CourseSelectionScreen', true],
  ['modules', '../../../screens/UnitSelection/UnitSelectionScreen', true],
  ['lessons of a module', '../../../screens/LevelSelection/LevelSelectionScreen', true],
  ['lesson activities', '../../../screens/LessonSelection/LessonSelectionScreen', true],
];
const find = (r: ReactTestRenderer, id: string) => r.root.findAll(n => n.props?.testID === id);
// The button stand-in draws one host element that keeps every prop.
const retryButtons = (r: ReactTestRenderer) =>
  find(r, 'content-unavailable-retry').filter(n => n.type === ('appbutton' as any) && typeof n.props.onPress === 'function');
const backButtons = (r: ReactTestRenderer) =>
  find(r, 'content-unavailable-back').filter(n => n.type === ('appbutton' as any) && typeof n.props.onPress === 'function');
const textOf = (n: any): string => (n.children as any[]).map(c => (typeof c === 'string' ? c : textOf(c))).join('');
const reset = (reason: Reason, corporate: boolean) => {
  world.reason = reason;
  world.canGoBack = true;
  world.back = 0;
  world.replaced = [];
  world.rows = false;
  world.fetched = 0;
  state.isCorporate = corporate;
};

for (const [label, path, hasBack] of SCREENS) {
  const Screen = () => require(path).default;
  for (const corporate of [true, false]) {
    const theme = corporate ? 'corporate' : 'kids';

    check(`${label} (${theme}): the message for each reason, announced politely`, () => {
      for (const reason of ['needsConnection', 'unavailable'] as const) {
        reset(reason, corporate);
        const r = render(h(Screen()));
        assert.equal(find(r, 'content-unavailable').length > 0, true, `${reason}: the state is drawn`);
        const msg = find(r, 'content-unavailable-message')[0];
        assert.equal(textOf(msg), `screen.offline.${reason}`);
        assert.equal(msg.props.accessibilityRole, 'alert');
        assert.equal(msg.props.accessibilityLiveRegion, 'polite');
        r.unmount();
      }
    });

    check(`${label} (${theme}): ${hasBack ? 'a back button that goes back, or Home when there is nothing to go back to' : 'no back button (Home has no screen before it)'}`, () => {
      reset('needsConnection', corporate);
      const r = render(h(Screen()));
      const back = backButtons(r);
      if (!hasBack) {
        assert.equal(find(r, 'content-unavailable-back').length, 0, 'no button at all');
        assert.equal(backButtons(r).length, 0);
        r.unmount();
        return;
      }
      assert.equal(back.length, 1);
      assert.equal(back[0].props.label, 'button.back');
      act(() => back[0].props.onPress());
      assert.equal(world.back, 1, 'goes back');
      assert.deepEqual(world.replaced, []);
      r.unmount();
      world.canGoBack = false;
      const r2 = render(h(Screen()));
      act(() => backButtons(r2)[0].props.onPress());
      assert.equal(world.back, 1, 'did not pop');
      assert.deepEqual(world.replaced, ['/home/subjects'], 'goes Home');
      r2.unmount();
    });

    check(`${label} (${theme}): a retry button that asks again (the quiz has none)`, () => {
      reset('unavailable', corporate);
      const r = render(h(Screen()));
      const retry = retryButtons(r);
      assert.equal(retry.length, 1);
      assert.equal(retry[0].props.label, 'screen.myProgress.retry');
      const before = world.fetched;
      act(() => retry[0].props.onPress());
      assert.equal(world.fetched, before + 1, 'it fetches again');
      r.unmount();
      reset(null, corporate);
      const r2 = render(h(Screen()));
      assert.equal(retryButtons(r2).length, 0, 'no retry when nothing is wrong');
      r2.unmount();
    });

    check(`${label} (${theme}): no message while the list is loading or has rows`, () => {
      reset(null, corporate);
      const r = render(h(Screen()));
      assert.equal(find(r, 'content-unavailable').length, 0, 'loading: nothing yet');
      r.unmount();
      reset(null, corporate);
      world.rows = true;
      const r2 = render(h(Screen()));
      assert.equal(find(r2, 'content-unavailable').length, 0, 'rows: the list');
      r2.unmount();
    });
  }
}

check('Home fetches when it is focused', () => {
  reset(null, true);
  const r = render(h(require('../../../screens/SubjectSelection/SubjectSelectionScreen').default));
  assert.equal(world.fetched, 1, 'a curricula fetch on the first focus');
  fireFocus();
  assert.equal(world.fetched, 2, 'and another each time Home regains focus');
  fireFocus();
  assert.equal(world.fetched, 3);
  act(() => r.unmount());
  fireFocus();
  assert.equal(world.fetched, 3, 'nothing once it is gone');
});

// ---------------------------------------------------------------- the picture
const emptyPage = (reason: 'needsConnection' | 'unavailable', corporate: boolean) => {
  state.isCorporate = corporate;
  return render(h(require('../ContentUnavailable').default, { reason }));
};
const picturesOf = (r: ReactTestRenderer) =>
  r.root.findAll(n => n.type === 'img' || n.type === 'svg').map(n => `${n.type as string} ${n.props.id ?? n.props.source.uri}`);
check('kids: a picture for each reason, skipped by screen readers; corporate has none', () => {
  // "Needs a connection" must show when there is none, so it is no file to fetch.
  for (const [reason, picture] of [['needsConnection', 'svg NeedsConnection'], ['unavailable', 'img NothingHere']] as const) {
    const r = emptyPage(reason, false);
    assert.deepEqual(picturesOf(r), [picture]);
    const box = r.root.findAll(n => typeof n.type === 'string' && n.props['data-testid'] === 'content-unavailable-picture');
    assert.deepEqual(box.map(n => n.props['aria-hidden']), [true]);
    assert.equal(box[0].findAll(n => n.type === 'img' || n.type === 'svg').length, 1, 'the picture is in the hidden box');
    assert.deepEqual(picturesOf(emptyPage(reason, true)), []);
  }
});
check('kids: no picture in a low window, where it would push the buttons off the screen', () => {
  for (const [height, count] of [[480, 1], [479, 0]]) {
    world.height = height;
    assert.equal(picturesOf(emptyPage('needsConnection', false)).length, count, `${height}`);
  }
  world.height = 800;
});
check('the two buttons: one width under the picture in kids, at the start of the line in corporate', () => {
  for (const corporate of [false, true]) {
    state.isCorporate = corporate;
    const r = render(h(require('../ContentUnavailable').default, { reason: 'unavailable', onRetry: () => undefined, onBack: () => undefined }));
    const buttons = r.root.findAll(n => (n.type as string) === 'appbutton');
    assert.deepEqual(buttons.map(n => !!n.props.fullWidth), [!corporate, !corporate]);
    const column = buttons[0].parent!.parent!.props.style;
    assert.deepEqual(column, corporate ? { alignSelf: 'stretch' } : { width: '240px', maxWidth: '100%' });
  }
});

check('the reason strings exist in English and in Khmer, and the quiz strings are untouched', () => {
  const en = require('../../../locales/en.json');
  const km = require('../../../locales/km.json');
  for (const l of [en, km]) {
    assert.equal(typeof l.screen.offline.needsConnection, 'string');
    assert.equal(typeof l.screen.offline.unavailable, 'string');
  }
  assert.equal(
    en.screen.offline.needsConnection,
    'This page needs a connection the first time you open it. Connect to the internet and try again.',
  );
  assert.equal(en.screen.offline.unavailable, "This page can't be opened right now. Please try again later.");
  // The Khmer is a PM draft held for review (khmer-review-register): it must be
  // Khmer, not the English placeholder left behind.
  for (const k of ['needsConnection', 'unavailable'] as const) {
    assert.notEqual(km.screen.offline[k], en.screen.offline[k], `km ${k} is not the English placeholder`);
    assert.match(km.screen.offline[k], /[\u1780-\u17FF]/, `km ${k} is written in Khmer`);
  }
  assert.equal(en.screen.myProgress.retry, 'Retry');
  assert.equal(typeof km.screen.myProgress.retry, 'string');
  assert.equal(en.screen.quiz.unavailable, 'This quiz could not be loaded. Go back and try again later.');
});

done();
