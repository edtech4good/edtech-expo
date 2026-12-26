/**
 * The world My class and Learners are rendered in for their tests: the real
 * screens and parts over react-native-web, with the app's own texts, and
 * stand-ins for the data hooks, the store and the router. Import it first.
 */
import {
  act,
  assert,
  extra,
  h,
  real,
  RN,
  services,
  state,
  THEME,
  type ReactTestRenderer,
} from '../../../../components/ui/__tests__/a11yHarness';
import React from 'react';
import TestRenderer from 'react-test-renderer';
import corporateTokens from '../../../../themes/tokens/corporate';
import kidsTokens from '../../../../themes/tokens/kids';
import type { TeacherOverviewAnswer } from '../../../../models/Teacher';
import { answers, ASOF } from './answers';
import { texts } from './i18n';

export { act, assert, h };

export const world = {
  wide: false,
  /** A rail or a sidebar, so that a page draws its own title. */
  rail: false,
  /** Every address navigated to, and every action dispatched. */
  went: [] as unknown[],
  dispatched: [] as Array<{ type: string; payload: unknown }>,
  sort: 'name',
  classId: 's1',
  classes: [] as ReturnType<typeof answers.classes>['classes'],
  classesLoaded: true,
  overview: {} as Record<string, unknown>,
  /** How many search inputs have been made. */
  inputs: 0,
  /** Whether the page is the one looked at, and how often it was scrolled. */
  shown: true,
  scrolls: 0,
};

const focusListeners = new Set<() => void>();
/** Leave the page for another, or come back to it. */
export const look = {
  away: () => act(() => {
    world.shown = false;
    focusListeners.forEach(listener => listener());
  }),
  back: () => act(() => {
    world.shown = true;
    focusListeners.forEach(listener => listener());
  }),
};

export const t = (key: string, options?: Record<string, unknown>) =>
  texts(state.language as 'en' | 'km')(key, options);

services.useNavShell = () => ({ usesTabletType: world.wide, hasPermanentNav: world.rail });
// A text in another language than the page's asks for that language's font.
services.useFont = (_weight?: string, _role?: string, language?: string | null) =>
  language ? `font-${language}` : 'font';
services.useTypeRole = () => ({ fontFamily: 'type', fontSize: 16, lineHeight: 24 });
services.useTeacherClass = () => ({
  answer: { data: world.classesLoaded ? { asof: ASOF, classes: world.classes } : undefined },
  classes: world.classes,
  current: world.classes.find(c => c.standardid === world.classId) ?? world.classes[0],
  choose: (id: string) => {
    world.classId = id;
  },
});
services.useTeacherOverview = () => world.overview;
// The module's table has tests of its own (glance.tsx): here it stays loading.
services.useTeacherModuleChoice = (modules?: Array<{ levelid: string }>) => ({
  current: modules?.[0],
  choose: () => undefined,
});
services.useTeacherModule = () => ({
  now: new Date(ASOF),
  loading: true,
  stale: false,
  unavailable: null,
  gone: false,
  refresh: async () => undefined,
});

extra['react-i18next'] = { __esModule: true, useTranslation: () => ({ t }) };
extra['expo-router'] = {
  __esModule: true,
  router: { navigate: (to: unknown) => world.went.push(to) },
  useFocusEffect: (effect: () => void | (() => void)) => {
    React.useEffect(() => {
      let leave: void | (() => void);
      const change = () => {
        leave?.();
        leave = world.shown ? effect() : undefined;
      };
      change();
      focusListeners.add(change);
      return () => {
        focusListeners.delete(change);
        leave?.();
      };
    }, [effect]);
  },
};
const store = () => ({
  setting: { language: state.language },
  teacherChoice: { sort: world.sort },
});
extra['@/redux'] = {
  __esModule: true,
  useAppSelector: (select: (s: unknown) => unknown) => select(store()),
  useAppDispatch: () => (action: { type: string; payload: unknown }) => {
    world.dispatched.push(action);
    if (action.type === 'sort') world.sort = action.payload as string;
  },
};
extra['@/redux/slices'] = {
  __esModule: true,
  getSelectedLanguage: (s: ReturnType<typeof store>) => s.setting.language,
  getTeacherChoice: (s: ReturnType<typeof store>) => s.teacherChoice,
  TeacherChoiceActions: { chooseSort: (payload: string) => ({ type: 'sort', payload }) },
};
extra['@/components/ui'] = { AppButton: real('../AppButton') };
delete extra['@/screens/MyProgress/awards/awardsLogic'];
extra['react-native-svg'] = {
  __esModule: true,
  default: (p: any) => h('svg', p, p.children),
  Circle: () => null,
  Line: () => null,
  Path: () => null,
};
extra['@expo/vector-icons'] = { __esModule: true, MaterialIcons: (p: any) => h('icon', p) };

// react-native-web's TextInput asks which element has the focus.
(globalThis as any).document ??= { activeElement: null };

export type Look = 'kids' | 'corporate';

/** A fresh start for one check. */
export function start(look: Look = 'kids', language: 'en' | 'km' = 'en') {
  Object.assign(THEME, look === 'kids' ? kidsTokens : corporateTokens);
  state.isCorporate = look === 'corporate';
  state.language = language;
  Object.assign(world, {
    wide: false,
    rail: false,
    went: [],
    dispatched: [],
    sort: 'name',
    classId: 's1',
    classes: answers.classes().classes,
    classesLoaded: true,
    overview: answered(answers.overview()),
    inputs: 0,
    shown: true,
    scrolls: 0,
  });
}

/** What useTeacherOverview gives for an answer. */
export function answered(
  data: TeacherOverviewAnswer | undefined,
  extraFields: Record<string, unknown> = {},
) {
  return {
    data,
    now: new Date(ASOF),
    loading: false,
    refreshing: false,
    stale: false,
    unavailable: null,
    gone: false,
    refresh: async () => undefined,
    ...extraFields,
  };
}

const nodeMock = {
  createNodeMock: (el: any) => {
    if (el.type === 'input') world.inputs += 1;
    const nothing = () => undefined;
    const scrolled = () => {
      world.scrolls += 1;
    };
    return {
      focus: nothing,
      scroll: scrolled,
      scrollTo: scrolled,
      addEventListener: nothing,
      removeEventListener: nothing,
      contains: () => false,
      getBoundingClientRect: () => ({ width: 0, height: 0, top: 0, left: 0 }),
    };
  },
};

export function show(Screen: React.ComponentType) {
  let r!: ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(h(Screen), nodeMock);
  });
  const hosts = (test: (p: any) => boolean) =>
    r.root.findAll(n => typeof n.type === 'string' && test(n.props));
  const textOf = (node: any): string =>
    node.children.map((c: any) => (typeof c === 'string' ? c : textOf(c))).join('');
  const page = {
    r,
    hosts,
    byId: (id: string) => hosts(p => p['data-testid'] === id),
    text: (id: string) => textOf(hosts(p => p['data-testid'] === id)[0]),
    /** Every piece of text on the page. */
    texts: () => {
      const out: string[] = [];
      const walk = (n: any) =>
        n.children.forEach((c: any) => (typeof c === 'string' ? out.push(c) : walk(c)));
      walk(r.root);
      return out;
    },
    /** The spoken sentences of the rows that can be pressed, under a prefix. */
    rows: (prefix: string) =>
      hosts(p => p.role === 'button' && String(p['data-testid']).startsWith(prefix)).map(
        n => n.props['aria-label'] as string,
      ),
    /** The texts that can be seen inside the node with this testID: not the
     * sentence said instead of them, nor one that only gives a column width. */
    shown: (id: string) =>
      hosts(p => p['data-testid'] === id)[0]
        .findAll(n => n.type === RN.Text)
        .filter(n => Object.assign({}, ...[n.props.style].flat(9).filter(Boolean)).opacity !== 0)
        .map(textOf),
    /** The host nodes drawn inside the node with this testID. */
    inside: (id: string) =>
      hosts(p => p['data-testid'] === id)[0].findAll(n => typeof n.type === 'string').length,
    update: () => act(() => r.update(h(Screen))),
    press: (id: string) => {
      const node = r.root.findAll(
        n => n.props.testID === id && typeof n.props.onPress === 'function',
      )[0];
      assert.ok(node, `nothing to press at ${id}`);
      act(() => node.props.onPress({}));
      act(() => r.update(h(Screen)));
    },
    type: (words: string) => {
      const field = r.root.findAll(
        n => n.props.testID === 'teacher-search' && typeof n.props.onChangeText === 'function',
      )[0];
      act(() => field.props.onChangeText(words));
    },
    close: () => act(() => r.unmount()),
  };
  return page;
}
