/**
 * The two Scores pages over react-native-web, with everything behind them real:
 * the app's reducers, the data hooks, the Api class over a stand-in server, the
 * shared parts and the app's own texts. Stand-ins only for the router, the
 * design and the shell.
 *
 * Import this first.
 */
import {
  assert,
  extra,
  h,
  real,
  services,
  state,
  THEME,
  type ReactTestInstance,
} from '../../../../components/ui/__tests__/a11yHarness';
import {
  act,
  ok,
  restart,
  serve,
  server,
  settle,
  store,
  stubs,
} from './teacherWorld';
import React from 'react';
import { Provider } from 'react-redux';
import TestRenderer from 'react-test-renderer';
import kidsTokens from '../../../../themes/tokens/kids';
import corporateTokens from '../../../../themes/tokens/corporate';
import { texts } from './i18n';
import type {
  TeacherModuleAnswer,
  TeacherModuleLesson,
  TeacherOverviewModule,
  TeacherPerson,
  TeacherQuestionStanding,
  TeacherQuizAnswer,
  TeacherQuizStanding,
  TeacherResult,
} from '../../../../models/Teacher';
import { answers, ASOF, module_ } from './answers';

export { act, assert, h, state, ok, serve, server, settle, store, answers, ASOF, module_ };
export * from './checks';

export const shell = { wide: false };
export const route = { params: {} as Record<string, string> };
/** Where the router was told to go, and the titles the page set. */
export const went: string[] = [];
/** How many pages the teacher's navigator has been through. */
export const navigated = { pages: 1 };
export const titles: string[] = [];
/** Told whenever a page sets a title, as a header is. */
export const titleSet = new Set<() => void>();
/** The props of what was given the keyboard focus, in order. */
export const focused: Array<Record<string, unknown>> = [];

const languages = { en: texts('en'), km: texts('km') };
const Module = require('node:module');
const load = Module._load;
const navigation = {
  setOptions: (options: { title?: string }) => {
    // An empty title too: a header draws what it is given.
    if (options.title === undefined) return;
    titles.push(options.title);
    titleSet.forEach(listener => listener());
  },
  getState: () => ({ history: Array(navigated.pages).fill({ type: 'route' }) }),
  goBack: () => went.push('back'),
};
Module._load = function (request: string, ...rest: unknown[]) {
  const loaded = load.call(this, request, ...rest);
  // A test of a phone sets state.os. react-native-web cannot name a node there,
  // so the node is given the focus directly.
  if (request === '../parts/focus') {
    return {
      moveFocusTo: (node: { focus: () => void } | null) =>
        state.os === 'web' ? loaded.moveFocusTo(node) : node?.focus(),
    };
  }
  if (request !== 'expo-router') return loaded;
  return {
    ...loaded,
    router: { navigate: (to: string) => went.push(to) },
    useLocalSearchParams: () => route.params,
    useNavigation: () => navigation,
  };
};
delete stubs['react-native'];
delete extra['@/redux'];
delete extra['@/redux/slices'];
delete extra['@/screens/MyProgress/awards/awardsLogic'];
extra['react-i18next'] = {
  __esModule: true,
  useTranslation: () => ({ t: languages[store.getState().setting.language as 'en' | 'km'] }),
};
extra['@/components/ui'] = {
  ...(extra['@/components/ui'] as object),
  AppButton: real('../AppButton'),
};
extra['@expo/vector-icons'] = {
  __esModule: true,
  MaterialIcons: (p: any) => h('icon', p),
};
// Tall enough for the picture of "not available" would need the app's images.
state.window = { width: 390, height: 400, fontScale: 1 };

services.useNavShell = () => ({
  usesTabletType: shell.wide,
  hasPermanentNav: false,
});
services.useFont = (w?: string, r?: string, l?: string) => `font-${w}-${r}-${l ?? ''}`;
services.useTypeRole = () => ({ fontFamily: 'type', fontSize: 16, lineHeight: 24 });
const hooks = require('../../../../services/hooks/useTeacher');
for (const name of Object.keys(hooks)) {
  if (name.startsWith('use')) services[name] = hooks[name];
}

// The setting's reducer changes the language of the app's own instance.
require('i18next').init({ lng: 'en', resources: {}, initImmediate: false });
const { SettingActions } = require('../../../../redux/slices/SettingSlice');
const { TeacherChoiceActions } = require('../../../../redux/slices/TeacherChoiceSlice');
export { TeacherChoiceActions };

export type Look = 'kids' | 'corporate';

/** A new start: signed in, nothing kept, in this design and language. */
export function begin(look: Look = 'kids', language: 'en' | 'km' = 'en') {
  mounted.splice(0).forEach(r => act(() => r.unmount()));
  restart();
  Object.assign(THEME, look === 'kids' ? kidsTokens : corporateTokens);
  state.isCorporate = look === 'corporate';
  state.os = 'web';
  store.dispatch(SettingActions.changeLanguageAction(language));
  shell.wide = false;
  route.params = {};
  went.length = 0;
  titles.length = 0;
  focused.length = 0;
  navigated.pages = 1;
}

const mounted: TestRenderer.ReactTestRenderer[] = [];

/** Draws a page and lets its requests answer. */
export async function open(element: () => React.ReactElement) {
  let r!: TestRenderer.ReactTestRenderer;
  const tree = () => h(Provider as any, { store }, element());
  act(() => {
    r = TestRenderer.create(tree(), {
      createNodeMock: element => ({
        focus: () => focused.push(element.props as Record<string, unknown>),
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        contains: () => false,
      }),
    });
  });
  mounted.push(r);
  await settle();
  const all = (test: (p: any) => boolean) =>
    r.root.findAll(n => typeof n.type === 'string' && test(n.props));
  const textsIn = (node: ReactTestInstance): string[] =>
    node.children.flatMap(c => (typeof c === 'string' ? [c] : textsIn(c)));
  const has = (testID: string) => all(p => p['data-testid'] === testID).length > 0;
  const host = (testID: string) => {
    const found = all(p => p['data-testid'] === testID);
    assert.ok(found.length > 0, `nothing at ${testID}`);
    return found[0];
  };
  /** The styles of the text that says exactly this, as one object. */
  const style = (text: string): Record<string, unknown> => {
    const found = all(p => p.style !== undefined).find(n => n.children[0] === text);
    assert.ok(found, `no text ${text}`);
    return Object.assign({}, ...[found!.props.style].flat(9).filter(Boolean));
  };
  return {
    r,
    style,
    all,
    has,
    host,
    texts: () => textsIn(r.root),
    textsIn: (testID: string) => textsIn(host(testID)),
    /** What a screen reader is told a control is called. */
    label: (testID: string) => host(testID).props['aria-label'] as string,
    /** The testIDs that start so, in the order they are drawn. */
    ids: (prefix: string) =>
      all(p => String(p['data-testid'] ?? '').startsWith(prefix)).map(
        p => p.props['data-testid'] as string,
      ),
    async press(testID: string) {
      const node = r.root.findAll(
        n => n.props.testID === testID && typeof n.props.onPress === 'function',
      )[0];
      assert.ok(node, `nothing to press at ${testID}`);
      // A handler's promise must not turn this into an async act.
      act(() => {
        node.props.onPress({});
      });
      await settle();
    },
    async rerender() {
      act(() => r.update(tree()));
      await settle();
    },
  };
}

// ---- invented data ------------------------------------------------------------
export const C1 = 's1';
export const C2 = 's2';

export const person = (studentid: string, firstname: string): TeacherPerson => ({
  studentid,
  firstname,
  username: `${studentid}.k`,
});
export const people = (count: number) =>
  Array.from({ length: count }, (_, i) => person(`st${i + 1}`, `Learner ${i + 1}`));

export const result = (
  studentid: string,
  best: number,
  passed = best >= 80,
  tries = 1,
): TeacherResult => ({ studentid, best, passed, tries, lasttry: ASOF });

export const quiz = (
  lessonquizid: string,
  over: Partial<TeacherModuleLesson['quizzes'][number]> = {},
): TeacherModuleLesson['quizzes'][number] => ({
  lessonquizid,
  lessonquizname: `Quiz ${lessonquizid}`,
  tried: 17,
  passed: 9,
  average: 61.4,
  hard: false,
  results: [],
  ...over,
});

export const lesson = (
  lessonorder: number,
  lessonname: string,
  quizzes: TeacherModuleLesson['quizzes'],
): TeacherModuleLesson => ({
  lessonid: `ls${lessonorder}`,
  lessonname,
  lessonorder,
  quizzes,
});

export const moduleAnswer = (
  lessons: TeacherModuleLesson[],
  over: Partial<TeacherModuleAnswer> = {},
): TeacherModuleAnswer => ({
  ...answers.module(),
  learners: people(24),
  lessons,
  ...over,
});

export const question = (
  number: number,
  right: number,
  tried: number,
  over: Partial<TeacherQuestionStanding['question']> = {},
): TeacherQuestionStanding => ({
  number,
  right,
  tried,
  question: {
    questionid: `qn${number}`,
    templatetypeid: 1,
    questiontext: `Stem ${number}?`,
    questionheading: { headingtext: `Heading ${number}?` },
    ...over,
  },
});

export const standing = (over: Partial<TeacherQuizStanding> = {}): TeacherQuizStanding => ({
  lessonquizid: 'q1',
  lessonquizname: 'Quiz',
  tried: 0,
  passed: 0,
  average: null,
  hard: false,
  results: [],
  questions: [],
  ...over,
});

export const quizAnswer = (
  quizzes: TeacherQuizStanding[],
  learners: TeacherPerson[],
  over: Partial<TeacherQuizAnswer> = {},
): TeacherQuizAnswer => ({ ...answers.quiz(), learners, quizzes, ...over });

// ---- what the server answers ---------------------------------------------------
export const paths = {
  classes: 'teacher/classes',
  overview: (c = C1) => `teacher/classes/${c}/overview`,
  module: (m: string, c = C1) => `teacher/classes/${c}/modules/${m}`,
  lesson: (l: string, c = C1) => `teacher/classes/${c}/lessons/${l}`,
  moduleQuiz: (m: string, c = C1) => `teacher/classes/${c}/modules/${m}/quiz`,
};

export function serveClass(modules: TeacherOverviewModule[], c = C1) {
  serve(paths.classes, ok(answers.classes()));
  serve(paths.overview(c), ok(answers.overview(c, modules)));
}
