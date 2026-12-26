/**
 * The practice screen with nothing to ask, rendered over react-native-web
 * (see src/components/ui/__tests__/a11yHarness.ts) with only the data hook,
 * the router, the store and the form library stood in for.
 *
 * Proves: offline with nothing kept (or a practice the server has nothing for)
 * shows the offline message with Back and Retry, in both themes; Back leaves
 * on the first tap (and goes to the lesson when there is nothing to go back
 * to); Retry asks the hook to fetch again; there is never an "N OF 0" in the
 * header (loading, no questions, either message); while still loading no
 * message shows; with questions the counter shows as before.
 *
 * Plain script run by `tsx` (package.json `test:offlinepractice`). Exits
 * non-zero on the first failure.
 */
import React from 'react';
import {
  act,
  assert,
  extra,
  h,
  render,
  services,
  state,
} from '../../../components/ui/__tests__/a11yHarness';
import { choiceQuestion } from '../../../transforms/__tests__/contentFixtures';
import kidsTokens from '../../../themes/tokens/kids';

const world: {
  language: string;
  back: number;
  replaced: unknown[];
  canGoBack: boolean;
  navOptions: any;
  fetches: number;
  mode: 'ready' | 'loading' | 'needsConnection' | 'unavailable';
} = {
  language: 'en', back: 0, replaced: [], canGoBack: true, navOptions: null, fetches: 0, mode: 'ready' };

const ROWS = [1, 2].map(n => ({
  lessonpracticeid: 'p1',
  lessonpracticequestionid: `pq${n}`,
  lessonpracticequestionorder: n,
  questionid: `q${n}`,
  question: choiceQuestion(),
}));
const NONE: any[] = [];
const PRACTICE_NAME = 'ការអនុវត្តការរាប់លេខពីមួយដល់ម្ភៃ';

const Pass = (p: any) => h(require('react-native-web').View, null, p.children);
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
  useNavigation: () => ({
    setOptions: (o: unknown) => {
      world.navOptions = o;
    },
    canGoBack: () => world.canGoBack,
    addListener: () => () => undefined,
  }),
};
extra['react-hook-form'] = {
  __esModule: true,
  useForm: (o: any) => {
    const ref = React.useRef<any>();
    if (!ref.current) {
      const values: Record<string, unknown> = { ...(o?.defaultValues ?? {}) };
      ref.current = {
        getValues: (n?: string) => (n ? values[n] : values),
        setValue: (n: string, v: unknown) => {
          values[n] = v;
        },
        handleSubmit: () => () => undefined,
        watch: () => ({ unsubscribe: () => undefined }),
      };
    }
    return ref.current;
  },
};
extra['@/redux'] = {
  __esModule: true,
  useAppSelector: (select: (s: unknown) => unknown) => select({}),
  useAppDispatch: () => () => undefined,
};
extra['@/redux/slices'] = {
  __esModule: true,
  ActivityProgressActions: require('../../../redux/slices/ActivityProgressSlice').ActivityProgressActions,
  getProfile: () => ({ schooluserid: 'u1' }),
  getLearnerId: () => 'u1',
  getSelectedLanguage: () => world.language,
  getSelectedLesson: () => ({ lessonid: 'ls1' }),
  getSelectedModule: () => ({ lessonpracticeid: 'p1', lessonpracticename: PRACTICE_NAME }),
};
extra['@/utils'] = { ...(extra['@/utils'] as object), createTimeStamp: () => 1700000000000 };
extra['@/components/ui/NavRail'] = { __esModule: true, NAV_RAIL_WIDTH: 72, default: Pass };
extra['@/components/ui/NavSidebar'] = { __esModule: true, NAV_SIDEBAR_WIDTH: 240, default: Pass };
extra['./Components/ResultPopUpModal'] = { __esModule: true, default: () => null };
const baseUi = extra['@/components/ui'] as any;
extra['@/components/ui'] = {
  ...baseUi,
  AppButton: (p: any) =>
    h(require('react-native-web').View, { testID: p.testID, onPress: p.onPress, accessibilityLabel: p.label }),
};
extra['react-native-safe-area-context'] = {
  __esModule: true,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
};
extra['@react-navigation/bottom-tabs'] = { __esModule: true, BottomTabBarHeightContext: React.createContext(undefined) };
const baseComponents = extra['@/components'] as any;
const Back = (p: any) => h(require('react-native-web').View, { testID: 'back', onPress: p.onPress });
extra['@/components'] = new Proxy(baseComponents, {
  get: (target, name: string) => (name === 'BackButton' ? Back : target[name]),
});

services.useNavShell = () => ({ isRail: false, isSidebar: false });
services.notifyResultQueued = () => undefined;
services.usePractice = () => ({
  fetch: async () => {
    world.fetches += 1;
  },
  isFetching: false,
  questions: world.mode === 'ready' ? ROWS : NONE,
  status: world.mode,
  saveResult: async () => ({ synced: true }),
});

const reset = (mode: typeof world.mode) => {
  world.back = 0;
  world.replaced = [];
  world.canGoBack = true;
  world.navOptions = null;
  world.fetches = 0;
  world.mode = mode;
  state.isCorporate = true;
};
const textOf = (n: any): string => n.children.map((c: any) => (typeof c === 'string' ? c : textOf(c))).join('');
const byId = (r: any, id: string) => r.root.findAll((n: any) => n.props?.testID === id);
const header = () => world.navOptions.headerRight?.() ?? null;

const out = console.log;
console.log = () => undefined;
let okCount = 0;
async function check2(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    okCount += 1;
    out(`ok  ${name}`);
  } catch (e) {
    console.error(`FAIL ${name}`);
    throw e;
  }
}
// The kids type scale's tablet eyebrow, so a counter that reads that role shows it.
const EYEBROW = kidsTokens.typeScale.km.tablet.eyebrow;
services.useTypeRole = (role: string) => ({
  fontFamily: 'NotoSansKhmer',
  ...(role === 'eyebrow' ? EYEBROW : { fontSize: 20, lineHeight: 26 }),
});
/** The size, line height, right margin and letter spacing the header's counter is drawn with. */
function counterStyle() {
  const r = render(world.navOptions.headerRight());
  const node = r.root.findAll((n: any) => n.type === require('react-native-web').Text)[0];
  const style = require('react-native-web').StyleSheet.flatten(node.props.style);
  r.unmount();
  return [style.fontSize, style.lineHeight, style.marginRight, Math.round(style.letterSpacing * 10) / 10];
}
const Screen = () => h(require('../PracticeScreen').default);

async function main() {
  for (const corporate of [true, false]) {
    for (const reason of ['needsConnection', 'unavailable'] as const) {
      await check2(`${corporate ? 'corporate' : 'kids'}, ${reason}: the message, Back on the first tap, Retry asks again, no "N OF 0"`, async () => {
        reset(reason);
        state.isCorporate = corporate;
        const r = render(h(Screen));
        assert.ok(byId(r, 'practice-unavailable').length > 0, 'the state is drawn');
        const msg = byId(r, 'practice-unavailable-message')[0];
        assert.equal(textOf(msg), `screen.offline.${reason}`);
        assert.equal(header(), null, 'no "1 OF 0"');
        // Kids has a menu button in that corner: it must be left alone.
        assert.equal('headerRight' in world.navOptions, corporate);
        assert.equal(byId(r, 'practice-progress-label').length, 0);
        const back = byId(r, 'practice-unavailable-back').find((n: any) => typeof n.props.onPress === 'function');
        act(() => back.props.onPress());
        assert.equal(world.back, 1, 'Back leaves on the first tap');
        const before = world.fetches;
        const retry = byId(r, 'practice-unavailable-retry').find((n: any) => typeof n.props.onPress === 'function');
        await act(async () => retry.props.onPress());
        assert.equal(world.fetches, before + 1, 'Retry fetches again');
        r.unmount();
        state.isCorporate = true;
      });
    }
  }

  await check2('the counter: kids take the eyebrow role\'s size, corporate keeps its own', async () => {
    // [size, line height, margin, spacing]; Latin spacing follows the size.
    for (const [language, corporate, kidsSpacing] of [['en', [12, undefined, 20, 1.2], 1.4], ['km', [13, 20, 20, 0], 0]] as const) {
      reset('ready');
      world.language = language;
      const r = render(h(Screen));
      assert.deepEqual(counterStyle(), [...corporate], `corporate ${language}`);
      r.unmount();
      reset('ready');
      world.language = language;
      state.isCorporate = false;
      const kids = render(h(Screen));
      assert.deepEqual(counterStyle(), [14, 24, 20, kidsSpacing], `kids ${language}`);
      kids.unmount();
      state.isCorporate = true;
    }
    world.language = 'en';
  });

  await check2('nothing to go back to: Back goes to the lesson', async () => {
    reset('needsConnection');
    world.canGoBack = false;
    const r = render(h(Screen));
    const back = byId(r, 'practice-unavailable-back').find((n: any) => typeof n.props.onPress === 'function');
    act(() => back.props.onPress());
    assert.deepEqual(world.replaced, [{ pathname: '/home/lessons', params: { lessonid: 'ls1' } }]);
    r.unmount();
  });

  await check2('still loading: no message and no "N OF 0"; with questions the counter shows', async () => {
    reset('loading');
    const r = render(h(Screen));
    assert.equal(byId(r, 'practice-unavailable').length, 0);
    assert.equal(header(), null);
    r.unmount();
    reset('ready');
    const r2 = render(h(Screen));
    assert.equal(byId(r2, 'practice-unavailable').length, 0);
    assert.equal(header().props.testID, 'practice-progress-label');
    assert.equal(header().props.children, 'screen.practice.progressLabel{"i":1,"n":2}');
    r2.unmount();
  });

  await check2('kids with questions: the counter, the progress bar and the Khmer name as a wrapped title', async () => {
    reset('ready');
    state.isCorporate = false;
    const r = render(h(Screen));
    assert.equal(header().props.testID, 'practice-progress-label');
    assert.equal(header().props.children, 'screen.practice.progressLabel{"i":1,"n":2}');
    assert.ok(byId(r, 'practice-progress-track').length > 0, 'the progress bar');
    assert.ok(JSON.stringify(world.navOptions.headerTitle()).includes(PRACTICE_NAME), 'the wrapped title');
    r.unmount();
    state.isCorporate = true;
  });

  console.log = out;
  out(`\n${okCount} checks passed`);
  process.exit(0);
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
