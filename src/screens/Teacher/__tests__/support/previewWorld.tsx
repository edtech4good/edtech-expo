/**
 * The learner's own lesson, video, practice, quiz and result screens, over
 * react-native-web, with everything that records real: the app's reducers, the
 * data hooks, the queue of results, the awards check and the Api class over a
 * stand-in server. Stand-ins for the router, the shell, the player and the
 * pieces of a page that record nothing.
 *
 * Import this first.
 */
import {
  assert,
  extra,
  h,
  real,
  RN,
  services,
  state,
  THEME,
  Pass,
} from '../../../../components/ui/__tests__/a11yHarness';
import { api, act, disk, ok, release, serve, server, settle, store, stubs, mount } from './teacherWorld';
import React from 'react';
import { Provider } from 'react-redux';
import TestRenderer from 'react-test-renderer';
import kidsTokens from '../../../../themes/tokens/kids';
import corporateTokens from '../../../../themes/tokens/corporate';
import { choiceQuestion } from '../../../../transforms/__tests__/contentFixtures';

export { act, assert, h, release, serve, server, settle, store, state, mount, api, disk, ok };
export * from './checks';

// The screens log as they draw; the checks print their own lines.
const print = console.log.bind(console);
console.log = (first?: unknown, ...rest: unknown[]) => {
  if (typeof first === 'string' && /^(ok |FAIL|\n|PRINT)/.test(first)) print(first, ...rest);
};

/** Every request: its method, its path and what it sent. */
export const calls: Array<{ method: string; url: string; body?: unknown }> = [];
const adapter = api.apiSauceInstance.axiosInstance.defaults.adapter as (config: any) => Promise<unknown>;
api.apiSauceInstance.axiosInstance.defaults.adapter = async (config: any) => {
  calls.push({
    method: String(config.method).toUpperCase(),
    url: String(config.url),
    ...(config.data ? { body: JSON.parse(config.data) } : {}),
  });
  return adapter(config);
};

/** The router: where it was told to go, and whether it can go back. */
export const nav = {
  went: [] as unknown[],
  canGoBack: true,
  params: {} as Record<string, string>,
  options: {} as Record<string, any>,
  /** What the notice of a result kept on the device was told. */
  notices: 0,
  offline: false,
};
export const video = { props: null as any };

/** The teacher's navigator, as the preview's layout sees it: what it was told. */
export const around = {
  history: 0,
  stacked: 0,
  did: [] as unknown[],
  /** The page the preview's stack draws, when a test wants one. */
  page: undefined as undefined | React.ComponentType,
};
/** The address the whole app reads, where a test sets it apart from the page's own. */
export const whole = { params: undefined as undefined | Record<string, string> };
/** A fault of one moment in drawing a page: it looks for the lesson's picture. */
export const drawing = { fails: false };
/** The space the phone keeps for its own bar at the top. */
export const phone = { top: 0 };
const navigation = {
  getState: () => ({
    index: 0,
    routes: [{ state: { index: around.stacked } }],
    history: [...Array(around.history).fill({ type: 'route' }), { type: 'drawer' }],
  }),
  goBack: () => around.did.push('goBack'),
  reset: (to: unknown) => around.did.push(['reset', to]),
  setOptions: (options: object) => Object.assign(nav.options, options),
  canGoBack: () => nav.canGoBack,
  addListener: () => () => undefined,
};
const router = {
  navigate: (to: unknown) => nav.went.push(['navigate', to]),
  replace: (to: unknown) => nav.went.push(['replace', to]),
  back: () => nav.went.push(['back']),
  canGoBack: () => nav.canGoBack,
};

extra['react-native-safe-area-context'] = {
  __esModule: true,
  useSafeAreaInsets: () => ({ top: phone.top, bottom: 0, left: 0, right: 0 }),
};
extra['@expo/vector-icons'] = { __esModule: true, MaterialIcons: () => null };
delete stubs['react-native'];
delete stubs['expo-router'];
delete extra['@/redux'];
delete extra['@/redux/slices'];
delete extra['@/screens/MyProgress/awards/awardsLogic'];
extra['expo-router'] = {
  __esModule: true,
  router,
  Redirect: (p: any) => h('redirect', { href: p.href }),
  useNavigation: () => navigation,
  useLocalSearchParams: () => nav.params,
  useGlobalSearchParams: () => whole.params ?? nav.params,
  Stack: Object.assign((p: any) => h('stack', p, p.children, around.page ? h(around.page) : null), {
    Screen: (p: any) => h('stack-screen', p),
  }),
  useFocusEffect: (effect: () => void | (() => void)) => React.useEffect(effect, [effect]),
};
extra['react-hook-form'] = {
  __esModule: true,
  useForm: (o: any) => {
    const ref = React.useRef<any>();
    if (!ref.current) {
      const values: Record<string, unknown> = { ...o?.defaultValues };
      ref.current = {
        getValues: (name?: string) =>
          name ? name.split('.').reduce((v: any, k) => v?.[k], values) : values,
        setValue: (name: string, v: unknown) => {
          values[name] = v;
        },
        handleSubmit: () => () => undefined,
        watch: () => ({ unsubscribe: () => undefined }),
      };
    }
    return ref.current;
  },
  FormProvider: Pass,
};
extra['@/components/ui/NavRail'] = { __esModule: true, NAV_RAIL_WIDTH: 88 };
extra['@/components/ui/NavSidebar'] = { __esModule: true, NAV_SIDEBAR_WIDTH: 248 };
extra['@react-navigation/bottom-tabs'] = {
  __esModule: true,
  BottomTabBarHeightContext: React.createContext(undefined),
};
extra['@react-navigation/elements'] = { __esModule: true, useHeaderHeight: () => 0 };
extra['../Practice/Components/ResultPopUpModal'] = { __esModule: true, default: () => null };
extra['./Components/ResultPopUpModal'] = { __esModule: true, default: () => null };
// Every question is a text choice, drawn by the real question shell.
const McqShell = React.forwardRef((p: any, ref) =>
  h(require('../../../Practice/Corporate/CorporateQuestionShell').default, {
    ...p,
    ref,
    Body: require('../../../Practice/Corporate/McqTextBody').default,
  }),
);
extra['@/screens/Practice/Corporate/registry'] = {
  __esModule: true,
  resolveQuestionModule: () => McqShell,
};
const PracticeContent = real('../../practices/PracticeContent');
const GenericModal = React.forwardRef((_p: any, _ref: any) => null);
const BackButton = (p: any) => h(RN.View, { testID: 'back', onPress: p.onPress });
const components: Record<string, unknown> = {
  __esModule: true,
  PracticeContent,
  GenericModal,
  BackButton,
  LayoutScrollView: Pass,
  EyebrowText: Pass,
  BlackVeil: Pass,
  Expanded: Pass,
  DefaultBackgroundImage: () => null,
  LessonStepRow: (p: any) =>
    h(RN.View, { testID: p.testID, onPress: p.onPress, accessibilityLabel: p.accessibilityLabel }),
  AppButton: (p: any) => h(RN.View, { testID: p.testID, onPress: p.onPress, accessibilityLabel: p.label }),
};
extra['@/components'] = components;
extra['@/components/kit'] = { __esModule: true, QuestionColumn: Pass };
extra['./ResultIllustration'] = { __esModule: true, default: () => null, hasResultIllustration: () => false, MASCOT_GAP: 0 };
extra['@/components/buttons/BackButton'] = { __esModule: true, default: BackButton };
extra['@/components/ui'] = {
  ...(extra['@/components/ui'] as object),
  AppButton: components.AppButton,
};
extra['@/utils'] = {
  __esModule: true,
  createTimeStamp: () => 1700000000000,
  getRemoteResourceUrl: () => {
    if (drawing.fails) throw new Error('cannot be drawn just now');
    return '';
  },
  isOnlineOnly: () => true,
  KeyExtractorHelper: () => 'k',
};
// The video screen: the player and its bar.
extra['expo-av'] = {
  __esModule: true,
  Video: React.forwardRef((p: any, ref: any) => {
    video.props = p;
    React.useImperativeHandle(ref, () => ({}));
    return null;
  }),
  ResizeMode: { CONTAIN: 'contain' },
};
extra['@/components/kit/audio/audioManager'] = { audioManager: { stop: async () => undefined } };
extra['./components/VideoControl'] = { __esModule: true, default: () => null };
extra['./components/ResumeVideoModal'] = { __esModule: true, default: () => null };
extra['./components/UnsupportedItemNotice'] = { __esModule: true, default: () => null };
extra['@/constants/LearningItems'] = { __esModule: true, isLearningItemSupported: () => true };
extra['expo-status-bar'] = { __esModule: true, StatusBar: () => null };
stubs['./useSetting'] = {
  __esModule: true,
  default: () => ({ retrieveFile: async () => '', updateResourcePath: () => undefined }),
};
stubs['./useResource'] = { __esModule: true, default: (p: { name: string }) => p.name };

state.window = { width: 390, height: 800, fontScale: 1 };
services.useNavShell = () => ({ isRail: false, isSidebar: false, hasPermanentNav: false });
services.useFont = () => 'font';
services.useTypeRole = () => ({ fontFamily: 'type', fontSize: 16, lineHeight: 24 });
// Read when called: a module takes '@/services' as it is when it loads.
services.useConnectivity = () => ({ isOffline: nav.offline });
services.setVideoFullScreen = () => undefined;
services.OfflineBannerHeightContext = require('../../../../services/offlineBannerHeight').OfflineBannerHeightContext;
services.notifyResultQueued = () => {
  nav.notices += 1;
};
for (const [name, path] of [
  ['useDesign', 'useDesign'],
  ['useRecognition', '../recognition'],
  ['useQuiz', 'useQuiz'],
  ['usePractice', 'usePractice'],
  ['useLearning', 'useLearning'],
  ['useResult', 'useResult'],
  ['useLesson', 'useLesson'],
  ['useSelection', 'useSelection'],
  ['useQuizPrefetch', 'useQuizPrefetch'],
  ['useActivityProgress', 'useActivityProgress'],
]) {
  const module = require(`../../../../services/hooks/${path}`);
  services[name] = module.default ?? module[name];
}

require('i18next').init({ lng: 'en', resources: {}, initImmediate: false });
export const slices = require('../../../../redux/slices');
const { clearAllData } = require('../../../../redux/CommonAction');

export type Look = 'kids' | 'corporate';
const mounted: TestRenderer.ReactTestRenderer[] = [];
export const unmountAll = () => mounted.splice(0).forEach(r => act(() => r.unmount()));

export const ROLE = { learner: 4, teacher: 2 };

/** A new start: nothing kept, then signed in as this person. */
export function begin(who: keyof typeof ROLE, look: Look = 'corporate', id: string = who) {
  unmountAll();
  store.dispatch(clearAllData());
  // Unsent results outlive a sign-out; a check starts without any.
  for (const item of store.getState().pendingResult.items) {
    store.dispatch(slices.PendingResultActions.dequeueResult(item.id));
  }
  signInAs(who, id);
  const tokens = look === 'kids' ? kidsTokens : corporateTokens;
  // What the theme provider adds to a design's own tokens, and the screens read.
  Object.assign(THEME, tokens, {
    breakpoints: { DEFAULT_MIN_WIDTH: 768, SIDEBAR_MIN_WIDTH: 1280 },
    layouts: { pageHorizontalPadding: 20, pageVerticalPadding: 20, tiny: 4, small: 8, medium: 16, large: 24, xlarge: 24, divider: 1, defaultRadius: 12 },
    fontSizes: { ...(tokens as any).fontSizes, subtitle: 18, caption: 12, eyebrow: 12, h2: 32, h3: 28, h4: 20, h5: 16 },
  });
  state.isCorporate = look === 'corporate';
  store.dispatch(slices.SettingActions.changeThemeAction(look));
  server.requests = [];
  server.routes.clear();
  calls.length = 0;
  Object.assign(nav, { went: [], canGoBack: true, params: {}, options: {}, notices: 0, offline: false });
  Object.assign(around, { history: 0, stacked: 0, did: [], page: undefined });
  phone.top = 0;
  drawing.fails = false;
  whole.params = undefined;
  video.props = null;
  serveContent();
}

export function signInAs(who: keyof typeof ROLE, id: string = who) {
  store.dispatch(
    slices.AuthenticationActions.updateAccessToken({
      accessToken: 'token',
      profile: { schooluserid: id, schooluserrole: ROLE[who], studentid: `student-${id}` },
    }),
  );
}

export const row = (kind: 'lessonquiz' | 'lessonpractice' | 'levelquiz', n: number, question = choiceQuestion()) => ({
  [`${kind}id`]: 'x',
  [`${kind}questionid`]: `${kind}${n}`,
  [`${kind}questionorder`]: n,
  [`${kind}questionstatus`]: true,
  questionid: `q${n}`,
  question: { ...question, questionid: `q${n}` },
});

export const LESSON = {
  lessonid: 'ls1',
  lessonorder: 4,
  lessonname: 'Adding',
  textLanguage: {},
  lessonlearnings: [{ lessonlearningid: 'v1', lessonlearningname: 'A film', lessonlearningorder: 1 }],
  lessonpractices: [{ lessonpracticeid: 'p1', lessonpracticename: 'Practise', lessonpracticeorder: 1 }],
  lessonquizzes: [{ lessonquizid: 'z1', lessonquizname: 'Check', lessonquizorder: 1 }],
};

export const film = (filename: string) => ({
  lessonlearningid: 'v1',
  lessonlearningname: 'A film',
  lessonlearningfileobject: { filename },
  studentlearningprogress: null,
});

export function serveContent() {
  serve('lesson/ls1/learning', ok(LESSON));
  serve('question/practice/p1', ok([row('lessonpractice', 1), row('lessonpractice', 2)]));
  serve('question/quiz/z1', ok([row('lessonquiz', 1), row('lessonquiz', 2), row('lessonquiz', 3)]));
  serve('question/level/L1', ok({ levelquizquestions: [row('levelquiz', 1), row('levelquiz', 2)] }));
  serve('lesson/learning/v1', ok(film('http://media.test/clip.mp4')));
}

/** Draws a screen and lets its requests answer. */
export async function open(element: () => React.ReactElement) {
  let r!: TestRenderer.ReactTestRenderer;
  const tree = () => h(Provider as any, { store }, element());
  act(() => {
    r = TestRenderer.create(tree());
  });
  mounted.push(r);
  await settle();
  return {
    r,
    rerender: async () => {
      act(() => r.update(tree()));
      await settle();
    },
    close: async () => {
      act(() => r.unmount());
      mounted.splice(mounted.indexOf(r), 1);
      await settle();
    },
  };
}

const realNow = Date.now;
let offset = 0;
// The question shell ignores taps for 500 ms after a change.
const tick = () => {
  offset += 5000;
  Date.now = () => realNow() + offset;
};

type Page = Awaited<ReturnType<typeof open>>;
const footer = (page: Page) =>
  page.r.root.findAll(
    n => typeof n.type !== 'string' && /^(footer-submit|result-next)$/.test(n.props?.testID ?? '') && n.props.label !== undefined,
  )[0];
export const option = (page: Page, label: string) =>
  page.r.root.findAll(
    n => typeof n.props?.testID === 'string' && /^answer-option-\d+$/.test(n.props.testID) && typeof n.props.onPress === 'function' && n.props.accessibilityLabel === label,
    { deep: false },
  )[0];

/** Picks this answer, presses the button, and goes on where one is offered. */
export async function answer(page: Page, label: string = '12') {
  tick();
  if (!option(page, label)) {
    throw new Error(`no option ${label}; asked ${JSON.stringify(calls.map(c => c.url))}`);
  }
  act(() => option(page, label).props.onPress());
  tick();
  await act(async () => {
    footer(page).props.onPress();
  });
  await settle();
  const next = page.r.root.findAll(n => typeof n.type !== 'string' && n.props?.testID === 'result-next' && n.props.label !== undefined)[0];
  if (next) {
    tick();
    await act(async () => {
      next.props.onPress();
    });
    await settle();
  }
}
