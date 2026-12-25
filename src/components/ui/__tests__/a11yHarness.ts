/**
 * Shared test harness for the learner-app accessibility render tests
 * (headingsRender, decorativeImagesRender, dialogsRender, offlineBannerRender).
 *
 * Renders the REAL screens and components with react-test-renderer over
 * react-native-web (see src/components/practices/__tests__/nativeStubs.ts),
 * replacing only their data hooks, router, store and layout shells with
 * stand-ins. What a screen reader would see is read off the host DOM nodes
 * react-native-web draws: accessibilityRole="header" is role="heading",
 * aria-hidden stays aria-hidden. Props react-native-web does not draw to the DOM
 * (importantForAccessibility, accessibilityElementsHidden, accessible,
 * onRequestClose) are read from the React elements instead, see `propsOf`.
 *
 * Import this FIRST in a test (it imports nativeStubs before anything else).
 */
import '../../practices/__tests__/nativeStubs';
import Module from 'node:module';
import assert from 'node:assert/strict';
import React from 'react';
import corporateTokens from '../../../themes/tokens/corporate';

export const h = React.createElement;
export const RN = require('react-native-web');
(globalThis as any).__DEV__ = false;

/** Mutable inputs the stand-in hooks read; a test sets what it needs before rendering. */
export const state: Record<string, any> = {
  profile: { studentfirstname: 'Ann', studentlastname: 'Lee', schoolusername: 'ann.lee' },
  isCorporate: true,
  language: 'en',
  /** What Platform.OS says; react-native-web's own answer is 'web'. */
  os: 'web',
  /** Every AccessibilityInfo.announceForAccessibility call, in order. */
  announcements: [] as string[],
  levelHeader: {
    unit: { levelname: 'Level One', leveldescription: 'About level one', textLanguage: {} },
    gradeName: 'Grade A',
    gradeNameLanguage: undefined,
  },
};

export const t = (key: string, o?: Record<string, unknown>) => (o ? `${key}${JSON.stringify(o)}` : key);
export const Pass = (p: any) => h(RN.View, null, p.children);
// SizedBox.Large and friends are components hanging off a component.
export const Box: any = new Proxy(Pass, {
  get: (target: any, k) => (typeof k === 'string' && /^[A-Z]/.test(k) ? Pass : target[k]),
});

export const THEME = {
  ...corporateTokens,
  fontSizes: { ...(corporateTokens as any).fontSizes, caption: 12, eyebrow: 10, h1: 40, h2: 32, h4: 20, h5: 16 },
  lineHeights: { h1: 48, h2: 40 },
  fontWeights: { h1: 'bold', h2: 'bold' },
  layouts: { pageHorizontalPadding: 20, pageVerticalPadding: 20, large: 24, medium: 16, small: 8 },
};
const TYPE = { fontFamily: 'NotoSansKhmer', fontSize: 20, lineHeight: 26 };

// Real components, resolved on first use (after the module redirects below are installed).
export const real = (path: string) => (p: any) => h(require(path).default, p);

/** Module redirects a test may add to or override before it requires a screen. */
export const extra: Record<string, unknown> = {
  'react-i18next': { __esModule: true, useTranslation: () => ({ t }) },
  'expo-router': {
    __esModule: true,
    router: { navigate: () => undefined, back: () => undefined },
    Redirect: () => null,
    useFocusEffect: () => undefined,
    useLocalSearchParams: () => ({ levelid: 'L1' }),
    useNavigation: () => ({ setOptions: () => undefined, addListener: () => () => undefined }),
  },
  '@/redux': {
    __esModule: true,
    useAppSelector: (select: (s: unknown) => unknown) => select({ setting: { language: state.language } }),
    useAppDispatch: () => () => undefined,
  },
  '@/redux/slices': {
    __esModule: true,
    getSelectedLanguage: (s: { setting: { language: string } }) => s.setting.language,
    getSelectedUnit: () => ({ levelid: 'L1' }),
    getGrantedStorageDirectory: () => 'dir',
    SettingActions: { changeLanguageAction: () => ({}) },
  },
  'react-native-safe-area-context': { __esModule: true, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) },
  'react-hook-form': {
    __esModule: true,
    useForm: () => ({ handleSubmit: () => () => undefined, watch: () => ({ unsubscribe: () => undefined }) }),
    FormProvider: Pass,
  },
  '@/utils': {
    __esModule: true,
    isOnlineOnly: () => true,
    KeyExtractorHelper: () => 'k',
    getRemoteResourceUrl: () => '',
  },
  '@/screens/MyProgress/awards/awardsLogic': {
    __esModule: true,
    certificateOnLevel: () => null,
    overviewNeedsRecognition: () => false,
  },
  '@/components/kit': { __esModule: true, QuestionColumn: Pass },
  '@/components/ui': {
    __esModule: true,
    EyebrowText: real('../EyebrowText'),
    Chip: (p: any) => h(RN.Text, null, p.label),
    TierChip: (p: any) => h(RN.Text, null, p.label),
    toStepInfo: () => ({}),
    CorporateCardGrid: () => null,
    AppTextField: () => null,
  },
  '@/components': new Proxy(
    { __esModule: true, EyebrowText: real('../EyebrowText') },
    {
      get: (target: any, name: string) => {
        if (name in target) return target[name];
        if (name === 'Chip') return (p: any) => h(RN.Text, null, p.label);
        if (name === 'SizedBox') return Box;
        if (/^(H\d|SH\d)$/.test(name)) return (p: any) => h(RN.Text, null, p.children);
        if (/^(FilledButton|OutlineButton|AppButton)$/.test(name))
          return (p: any) => h('button', { onClick: p.onPress }, p.children ?? p.label);
        return Pass;
      },
    },
  ),
  './ResultIllustration': { __esModule: true, default: () => null, hasResultIllustration: () => false, MASCOT_GAP: 8 },
  './useReducedMotion': { __esModule: true, default: () => false },
  'react-native-reanimated': {
    __esModule: true,
    default: { createAnimatedComponent: (c: unknown) => c, View: (p: any) => h('div', p, p.children) },
    Easing: { bezier: () => undefined },
    useAnimatedProps: () => ({}),
    useAnimatedStyle: () => ({}),
    useSharedValue: (v: unknown) => ({ value: v }),
    withTiming: (v: unknown) => v,
  },
};

/** Extra members of the '@/services' stand-in. */
export const services: Record<string, unknown> = {};

const anyModule = Module as any;
const load = anyModule._load;
anyModule._load = function (request: string, ...rest: unknown[]) {
  if (request === '@/services')
    return {
      __esModule: true,
      useAuth: () => ({ profile: state.profile, login: () => undefined, error: '', resetError: () => undefined }),
      useDesign: () => ({ isCorporate: state.isCorporate }),
      useFont: () => 'NotoSansKhmer',
      useTypeRole: () => TYPE,
      useBreakpoint: (o: { mobile: unknown }) => o.mobile,
      useParentLayout: () => ({ width: 300, height: 300 }),
      useResource: ({ name }: { name: string }) => (name ? `https://media.test/${name}` : ''),
      useScreenDimension: () => ({ windowWidth: 390, windowHeight: 800 }),
      useSetting: () => ({ requestStoragePermission: async () => undefined, updateResourcePath: async () => undefined }),
      useSubject: () => ({ fetch: () => undefined, subjects: [], selectSubject: async () => undefined }),
      useProgressSummary: () => ({ summary: null }),
      useLevel: () => ({ fetch: () => undefined, clear: () => undefined, selectLesson: async () => undefined, lessons: [] }),
      useAwardsOverview: () => ({ overview: null, refresh: () => undefined }),
      useLevelHeader: () => state.levelHeader,
      useLevelSteps: () => ({ stepsFor: () => undefined, lessonQuizUnsyncedFor: () => false, moduleQuiz: null }),
      useQuizPrefetch: () => undefined,
      ...services,
    };
  // nativeStubs' styled.<Tag>.attrs stand-in, with this harness's theme (font sizes and layouts).
  if (request === 'styled-components/native') {
    const base = load.call(this, request, ...rest);
    // styled(Component)`...` as well as styled.<Tag>`...`: keeps the props the wrapper receives.
    const wrap: any = (Comp: any) => {
      const make: any = () => (p: any) => h(Comp, p);
      make.attrs = () => make;
      return make;
    };
    const styled = new Proxy(wrap, { get: (target, k) => (k in target ? target[k] : base.default[k]) });
    return { ...base, default: styled, useTheme: () => THEME };
  }
  if (request in extra) return extra[request];
  if (request === 'react-native') {
    const rn = load.call(this, request, ...rest);
    return new Proxy(rn, {
      get: (target, k) => {
        // A test of a width rule sets state.window before it renders.
        if (k === 'useWindowDimensions') return () => state.window ?? { width: 390, height: 800 };
        // Keep every prop on the image so a test can read what the screen reader would be told.
        if (k === 'Image') return (p: any) => h('img', p);
        // A host <modal> that keeps every prop (onRequestClose, visible) and shows its children while visible.
        if (k === 'Modal') return (p: any) => h('modal', p, p.visible ? p.children : null);
        if (k === 'Platform') return new Proxy(target.Platform, { get: (pl, key) => (key === 'OS' ? state.os : pl[key]) });
        if (k === 'AccessibilityInfo')
          return new Proxy(target.AccessibilityInfo, {
            get: (ai, key) => (key === 'announceForAccessibility' ? (m: string) => state.announcements.push(m) : ai[key]),
          });
        return target[k];
      },
    });
  }
  return load.call(this, request, ...rest);
};

// react-native-web warns about deprecated accessibility props on every render.
const realWarn = console.warn;
console.warn = (...a: unknown[]) => {
  if (!/deprecated/.test(String(a[0]))) realWarn(...a);
};

// eslint-disable-next-line import/first
import TestRenderer, { act, ReactTestInstance, ReactTestRenderer } from 'react-test-renderer';
export { act, ReactTestInstance, ReactTestRenderer };
export { assert };

let passed = 0;
// A run fails unless it reaches its end: if an awaited step never settles, Node
// would otherwise stop quietly with 0 before the checks. done() exits 0.
process.exitCode = 1;
export function check(name: string, fn: () => void) {
  try {
    const result: unknown = fn();
    // Nothing waits for a promise here, so its assertions could never fail a run.
    if (typeof (result as PromiseLike<unknown> | undefined)?.then === 'function') {
      throw new Error(`check "${name}" returned a promise: make it synchronous`);
    }
    passed += 1;
    console.log(`ok  ${name}`);
  } catch (e) {
    console.error(`FAIL ${name}`);
    throw e;
  }
}
export function done() {
  console.log(`\n${passed} checks passed`);
  // A rendered screen leaves a timer running (the Login form's); the checks are over.
  process.exit(0);
}

export function render(element: React.ReactElement): ReactTestRenderer {
  let r!: ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(element);
  });
  return r;
}

/** The host node (a DOM element) whose only child is exactly `text`. */
export function hostWithText(r: ReactTestRenderer, text: string): ReactTestInstance {
  const found = r.root.findAll(n => typeof n.type === 'string' && n.children.length === 1 && n.children[0] === text);
  assert.equal(found.length, 1, `expected one node showing "${text}", found ${found.length}`);
  return found[0];
}
export const isHeading = (n: ReactTestInstance) => n.props.role === 'heading';
export const isHidden = (n: ReactTestInstance) => n.props['aria-hidden'] === true;
