/**
 * The page of one learner: the card, the modules and their pictures, the
 * quizzes, awards and certificates, its states, and going from one learner to
 * another. Rendered over react-native-web with the app's own texts.
 *
 * Plain script run by `tsx`. Exits non-zero on the first failure.
 */
import {
  act, assert, check, done, extra, h, real, render, RN, services, state, THEME, Pass, Box,
} from '../../../components/ui/__tests__/a11yHarness';
import type { ReactTestInstance, ReactTestRenderer } from '../../../components/ui/__tests__/a11yHarness';
import React from 'react';
import TestRenderer from 'react-test-renderer';
import kidsTokens from '../../../themes/tokens/kids';
import corporateTokens from '../../../themes/tokens/corporate';
import { texts } from './support/i18n';
import { answers, ASOF } from './support/answers';
import type { TeacherLearnerAnswer, TeacherLearnerModule } from '../../../models/Teacher';

const tt = { en: texts('en'), km: texts('km') };
let studentid = 'st1';
let wide = false;
let answer: any;
/** What the header was last given, and every time it was given anything. */
let header: any = {};
const titles: string[] = [];
let went: string[] = [];
let kept: Record<string, unknown> = {};
let chosenClass = 's1';

const navigation = {
  setOptions: (o: any) => {
    header = { ...header, ...o };
    titles.push(o.title);
  },
  getState: () => ({ history: [{ type: 'route' }] }),
  goBack: () => went.push('back'),
};

extra['react-i18next'] = {
  __esModule: true,
  useTranslation: () => ({ t: tt[state.language as 'en' | 'km'] }),
};
extra['expo-router'] = {
  __esModule: true,
  router: { navigate: (to: string) => went.push(to) },
  useFocusEffect: () => undefined,
  useLocalSearchParams: () => ({ studentid, levelid: 'L1' }),
  useNavigation: () => navigation,
};
delete extra['@/screens/MyProgress/awards/awardsLogic'];
extra['@/components/ui'] = { ...(extra['@/components/ui'] as object), AppButton: real('../AppButton') };
extra['@expo/vector-icons'] = { __esModule: true, MaterialIcons: (p: any) => h('icon', p) };
const BAGS = ['tiger', 'rabbit', 'elephant', 'dog', 'lion', 'bear'];
extra['@/constants'] = { __esModule: true, ModulePictures: BAGS, ProgressCardColors: [{}, {}, {}] };
extra['@/components/CardPicture'] = {
  __esModule: true,
  default: (p: any) => h('bag', { picture: p.picture, uploaded: p.uploaded }),
};
extra['@/utils'] = {
  __esModule: true,
  getRemoteResourceUrl: (name: string) => `media/${name}`,
  KeyExtractorHelper: (item: any) => item.levelid,
};
const appState = () => ({
  setting: { language: state.language },
  kept,
});
extra['@/redux'] = {
  __esModule: true,
  useAppSelector: (select: (s: unknown) => unknown) => select(appState()),
  useAppDispatch: () => () => undefined,
};
extra['@/redux/slices'] = {
  __esModule: true,
  getSelectedLanguage: (s: any) => s.setting.language,
  getProfile: () => ({ schooluserid: 'teacher-1' }),
  getTeacherChoice: () => ({ classId: chosenClass }),
  getSelectedCourse: () => ({ gradeid: 'g1' }),
  getTeacherEntry: (_owner: string, key: string | null) => (s: any) =>
    key && s.kept[key] ? { data: s.kept[key] } : undefined,
  teacherKeys: { classes: 'classes', overview: (id: string) => `overview/${id}` },
};
// The learner's own module list, for the picture it gives each place.
const listed: Array<{ title: string; image: string }> = [];
let learnerUnits: any[] = [];
extra['@/components'] = {
  __esModule: true,
  BackButton: () => null,
  LayoutScrollView: Pass,
  DefaultBackgroundImage: () => null,
  CorporateCardGrid: () => null,
  SizedBox: Box,
  ProgressCard: (p: any) => {
    listed.push({ title: p.title, image: p.image });
    return null;
  },
};
extra['@/components/useKidsGrid'] = { __esModule: true, default: () => ({ columns: 1 }) };
extra['@/screens/goBackOrHome'] = { __esModule: true, goBackOrHome: () => undefined };
Object.assign(services, {
  useFont: (w?: string, r?: string, l?: string) => `font-${w}-${r}-${l ?? ''}`,
  useTypeRole: () => ({ fontFamily: 'type', fontSize: 16, lineHeight: 24 }),
  useNavShell: () => ({ usesTabletType: wide, hasPermanentNav: false }),
  useTeacherLearner: () => answer,
  useUnit: () => ({ fetch: () => undefined, units: learnerUnits, clear: () => undefined, selectUnit: () => undefined, unavailable: null }),
  useProgressSummary: () => ({ summary: undefined }),
});

const LearnerScreen = require('../LearnerScreen').default;
const { khmerRoom } = require('../../../components/ui/khmerRoom') as typeof import('../../../components/ui/khmerRoom');
const { quizRows } = require('../learner/rows') as typeof import('../learner/rows');
const UnitSelectionScreen = require('../../UnitSelection/UnitSelectionScreen').default;

/** Contrast of two colours as RNW writes them: "#rrggbb" or "rgb(a)(r, g, b)". */
function contrast(a: string, b: string): number {
  const light = (colour: string) => {
    const parts = colour.startsWith('#')
      ? [1, 3, 5].map(i => parseInt(colour.slice(i, i + 2), 16))
      : colour.match(/[\d.]+/g)!.slice(0, 3).map(Number);
    const [r2, g, bl] = parts.map(v => {
      const x = v / 255;
      return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r2 + 0.7152 * g + 0.0722 * bl;
  };
  const [high, low] = [light(a), light(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

function design(name: 'kids' | 'corporate') {
  Object.assign(THEME, name === 'kids' ? kidsTokens : corporateTokens);
  state.isCorporate = name === 'corporate';
}

const NOW = new Date(ASOF);
const DAY = 86_400_000;
const ago = (days: number) => new Date(NOW.getTime() - days * DAY).toISOString();
/** Noon on the device's own clock: the same calendar day in every time zone. */
const noon = (year: number, month: number, day: number) =>
  new Date(year, month - 1, day, 12).toISOString();

const answered = (data: TeacherLearnerAnswer, more: object = {}) => ({
  data,
  now: NOW,
  loading: false,
  refreshing: false,
  stale: false,
  savedAt: NOW.getTime(),
  unavailable: null,
  gone: false,
  refresh: async () => undefined,
  ...more,
});

function learner(change: Partial<TeacherLearnerAnswer> = {}): TeacherLearnerAnswer {
  return { ...answers.learner(studentid), ...change };
}

const mod = (
  levelid: string,
  done: number,
  total: number,
  completed = false,
  gradeid = 'g1',
  curriculumid = 'c1',
): TeacherLearnerModule => ({
  levelid,
  levelname: `Module ${levelid}`,
  levelorder: 1,
  grade: { gradeid, gradename: `Grade ${gradeid}` },
  curriculum: { curriculumid, curriculumname: `Curriculum ${curriculumid}` },
  lessonsCompleted: done,
  lessonsTotal: total,
  completed,
});

const quiz = (n: number, change: object = {}): TeacherLearnerAnswer['quizzes'][number] => ({
  level: { levelid: 'lv1', levelname: 'Adding', levelorder: 1 },
  lesson: { lessonid: `ls${n}`, lessonname: `Lesson name ${n}`, lessonorder: n },
  tries: 2,
  best: 90,
  passed: true,
  lasttry: noon(2026, 12, 21),
  ...change,
});

let r: ReactTestRenderer;
function open(data: TeacherLearnerAnswer | undefined, more: object = {}) {
  answer = answered(data as TeacherLearnerAnswer, more);
  header = {};
  act(() => {
    r = TestRenderer.create(h(LearnerScreen), {
      createNodeMock: (el: any) => {
        if (el.props['data-testid'] === 'teacher-learner') scrollers += 1;
        return {
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
          scrollTo: () => undefined,
          focus: () => focused.push(el.props),
          props: el.props,
        };
      },
    });
  });
  return r;
}
const hosts = (test: (p: any, type: string) => boolean) =>
  r.root.findAll(n => typeof n.type === 'string' && test(n.props, n.type as string));
const byId = (id: string) => hosts(p => p['data-testid'] === id);
const textsOf = (node: ReactTestInstance): string[] => {
  const out: string[] = [];
  const walk = (n: ReactTestInstance): void =>
    n.children.forEach(c => (typeof c === 'string' ? out.push(c) : walk(c)));
  walk(node);
  return out;
};
const all = () => textsOf(r.root);
const shows = (text: string) => all().includes(text);
const within = (id: string) => byId(id).map(n => textsOf(n).join('|'));
/** What a row says to a screen reader on the web: its hidden sentence, the last text. */
const sentences = (id: string) => byId(id).map(n => textsOf(n).slice(-1)[0]);
const press = (testID: string) => {
  const node = r.root.findAll(n => n.props.testID === testID && typeof n.props.onPress === 'function')[0];
  assert.ok(node, `nothing to press at ${testID}`);
  act(() => node.props.onPress({}));
};
/** What was given the focus. */
const focused: any[] = [];
/** How many times the page's scroller has been put on the screen. */
let scrollers = 0;

async function main() {
  design('corporate');

  await check('the card: username and class, lessons, last active today, the percent', () => {
    open(learner());
    assert.ok(shows('testa.k · Class 1A'));
    assert.ok(shows('6 of 12 lessons · last active today'));
    assert.deepEqual(textsOf(byId('teacher-learner-percent')[0]), ['50%']);
    assert.equal(byId('teacher-learner-reason').length, 0);
    assert.equal(sentences('teacher-learner-summary')[0], 'testa.k · Class 1A, 6 of 12 lessons · last active today, 50%');
  });

  await check('without a class only the username; 9 days ago; never', () => {
    const base = answers.learner().learner;
    open(learner({ learner: { ...base, class: null, lastactive: ago(9) } }));
    assert.ok(shows('testa.k'));
    assert.ok(!all().some(x => x.includes('Class 1A')));
    assert.ok(shows('6 of 12 lessons · last active 9 days ago'));
    open(learner({ learner: { ...base, lastactive: null } }));
    assert.ok(shows('6 of 12 lessons · never active'));
  });

  await check('each reason on a line of its own, with an icon', () => {
    const base = answers.learner().learner;
    const lesson = { lessonid: 'l', lessonname: 'x', lessonorder: 7 };
    const level = { levelid: 'lv', levelname: 'y', levelorder: 1 };
    const stuck = { reason: 'stuck' as const, level, lesson, tries: 3, best: 60 };
    open(learner({ reasons: [stuck] }));
    assert.deepEqual(within('teacher-learner-reason'), ['Tried the Lesson 7 quiz 3 times, best 60%']);
    open(learner({ reasons: [stuck, { reason: 'inactive', days: 9 }], learner: { ...base, lastactive: ago(9) } }));
    assert.deepEqual(within('teacher-learner-reason'), [
      'Tried the Lesson 7 quiz 3 times, best 60%',
      'Nothing for 9 days',
    ]);
    for (const line of byId('teacher-learner-reason'))
      assert.equal(line.findAll(n => n.type === ('icon' as any)).length, 1);
  });

  await check('0 of 0 says there are no lessons and shows a dash; 12 of 12 is 100%; 1 and 299 of 300 are never 0% or 100%', () => {
    const percent = (lessonsCompleted: number, lessonsTotal: number) => {
      open(learner({ totals: { lessonsCompleted, lessonsTotal } }));
      return textsOf(byId('teacher-learner-percent')[0])[0];
    };
    assert.equal(percent(0, 0), '–');
    assert.ok(shows('No lessons yet · last active today'));
    assert.equal(percent(12, 12), '100%');
    assert.equal(percent(1, 300), '1%');
    assert.ok(shows('1 of 300 lessons · last active today'));
    assert.equal(percent(299, 300), '99%');
  });

  await check('modules: done, all lessons but not done, not started; one group has no heading', () => {
    open(learner({ modules: [mod('a', 4, 4, true), mod('b', 4, 4, false), mod('c', 0, 4)] }));
    assert.deepEqual(sentences('teacher-module-row'), [
      'Module a, 4 of 4 lessons, Done',
      'Module b, 4 of 4 lessons',
      'Module c, Not started',
    ]);
    assert.equal(all().filter(x => x === 'Done').length, 1);
    assert.ok(!all().some(x => x.startsWith('Curriculum ')));
    open(learner());
    assert.ok(shows('No modules yet'));
  });

  await check('no lesson done but a quiz of the module tried: not "Not started"', () => {
    const level = (levelid: string) => ({ levelid, levelname: levelid, levelorder: 1 });
    open(
      learner({
        modules: [mod('a', 0, 4), mod('b', 0, 4), mod('c', 0, 4)],
        quizzes: [quiz(1, { level: level('a') }), quiz(2, { level: level('b'), lesson: null })],
      }),
    );
    assert.deepEqual(sentences('teacher-module-row'), [
      'Module a, 0 of 4 lessons',
      'Module b, 0 of 4 lessons',
      'Module c, Not started',
    ]);
  });

  await check('two grades and two curricula have a heading each', () => {
    const headings = () =>
      hosts(p => p.role === 'heading').map(n => textsOf(n).join('')).filter(x => x.startsWith('Curriculum'));
    open(learner({ modules: [mod('a', 0, 1), mod('b', 0, 1, false, 'g2')] }));
    assert.deepEqual(headings(), ['Curriculum c1 · Grade g1', 'Curriculum c1 · Grade g2']);
    open(learner({ modules: [mod('a', 0, 1), mod('b', 0, 1, false, 'g1', 'c2')] }));
    assert.deepEqual(headings(), ['Curriculum c1 · Grade g1', 'Curriculum c2 · Grade g1']);
  });

  await check('kids: each module has the bag the learner\'s own module list gives it', () => {
    design('kids');
    const first = Array.from({ length: 8 }, (_, i) => mod(`a${i}`, 0, 1));
    const second = [mod('b0', 0, 1, false, 'g2'), mod('b1', 0, 1, false, 'g2')];
    const bags = (modules: TeacherLearnerModule[]) => {
      listed.length = 0;
      learnerUnits = modules.map(m => ({ levelid: m.levelid, levelname: m.levelname }));
      act(() => {
        render(h(UnitSelectionScreen));
      });
      return listed.map(x => x.image);
    };
    // The learner's list shows one grade at a time.
    const theirs = [...bags(first), ...bags(second)];
    open(learner({ modules: [...first, ...second] }));
    const mine = hosts((_p, type) => type === 'bag').map(n => n.props.picture);
    assert.equal(mine.length, 10);
    assert.deepEqual(mine, theirs);
    assert.equal(mine[6], 'tiger');
    assert.equal(mine[8], 'tiger');
    assert.equal(hosts((_p, type) => type === 'bag')[0].props.uploaded, 'media/level-a0.jpg');
    assert.equal(byId('teacher-module-number').length, 0);
  });

  await check('corporate: the number of its place in its grade, and no bag', () => {
    design('corporate');
    open(learner({ modules: [mod('a', 0, 1), mod('b', 0, 1), mod('c', 0, 1, false, 'g2')] }));
    assert.deepEqual(within('teacher-module-number'), ['1', '2', '1']);
    assert.equal(hosts((_p, type) => type === 'bag').length, 0);
    // The number is text: at least 4.5:1 on its tile.
    const tile = byId('teacher-module-number')[0];
    const background = RN.StyleSheet.flatten(tile.props.style).backgroundColor as string;
    const number = tile.find(n => typeof n.type === 'string' && n.children[0] === '1');
    const colour = RN.StyleSheet.flatten(number.props.style).color as string;
    assert.ok(contrast(colour, background) >= 4.5, `${colour} on ${background}`);
  });

  await check('quizzes: none, one, ten without a button, eleven with "Show all 11"', () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => quiz(i + 1));
    open(learner());
    assert.ok(shows('No quiz tried yet'));
    for (const n of [1, 10]) {
      open(learner({ quizzes: many(n) }));
      assert.equal(byId('teacher-quiz-row').length, n);
      assert.equal(byId('teacher-quiz-show-all').length, 0);
    }
    open(learner({ quizzes: many(11) }));
    assert.equal(byId('teacher-quiz-row').length, 10);
    assert.ok(shows('Show all 11'));
    // 48 high in both designs: corporate's "md" is 44.
    const button = r.root.findAll(n => n.props.testID === 'teacher-quiz-show-all' && n.props.size)[0];
    assert.equal(button.props.size, 'lg');
    focused.length = 0;
    press('teacher-quiz-show-all');
    assert.equal(focused.length, 1);
    assert.equal(focused[0]['data-testid'], 'teacher-quiz-first-new', 'the focus goes to a new row');
    assert.equal(focused[0].tabindex ?? focused[0].tabIndex, -1);
    const first = byId('teacher-quiz-first-new')[0];
    assert.ok(textsOf(first).includes('Lesson name 11'), 'the first row that was not there before');
    // In a browser the row inside stays there for a screen reader.
    for (let node = first.find(n => n.props['data-testid'] === 'teacher-quiz-row'); node !== first; node = node.parent!) {
      assert.notEqual(node.props['aria-hidden'], true);
    }
    assert.equal(byId('teacher-quiz-row').length, 11);
    assert.equal(byId('teacher-quiz-show-all').length, 0);
  });

  await check('on a phone each row is one element to a screen reader, the focused one included', () => {
    const quizzes = Array.from({ length: 12 }, (_, i) => quiz(i + 1));
    open(learner({ quizzes }));
    press('teacher-quiz-show-all');
    const rows = sentences('teacher-quiz-row');

    const native = RN as any;
    const before = { os: state.os, handle: native.findNodeHandle, focus: native.AccessibilityInfo.setAccessibilityFocus };
    const given: any[] = [];
    state.os = 'android';
    native.findNodeHandle = (node: any) => given.push(node.props);
    native.AccessibilityInfo.setAccessibilityFocus = () => undefined;
    try {
      open(learner({ quizzes }));
      press('teacher-quiz-show-all');
      /** The elements a screen reader stops at: those hidden, with all in them, are not. */
      const stops: string[] = [];
      const walk = (n: ReactTestInstance): void => {
        if (n.props.importantForAccessibility === 'no-hide-descendants') return;
        if (n.type === (RN.View as any) && n.props.accessible) stops.push(n.props.accessibilityLabel);
        n.children.forEach(c => typeof c !== 'string' && walk(c));
      };
      walk(r.root.find(n => n.type === (RN.View as any) && n.props.testID === 'teacher-learner-quizzes'));
      assert.equal(rows.length, 12);
      assert.deepEqual(stops, rows);
      assert.equal(given.length, 1);
      const got = r.root.find(n => n.type === (RN.View as any) && n.props.testID === 'teacher-quiz-first-new');
      assert.equal(given[0]['data-testid'], 'teacher-quiz-first-new');
      assert.equal(got.props.accessibilityLabel, rows[10], 'the focused element says its row');
    } finally {
      state.os = before.os;
      native.findNodeHandle = before.handle;
      native.AccessibilityInfo.setAccessibilityFocus = before.focus;
    }
  });

  await check('a result: 79.6 not passed reads 79%, 80 passed; one try, two tries; the date of the last try', () => {
    open(learner({ quizzes: [quiz(1, { best: 79.6, passed: false, tries: 1 }), quiz(2, { best: 80 })] }));
    assert.deepEqual(sentences('teacher-quiz-row'), [
      'Lesson name 1, Lesson 1 · 1 try · 21 Dec, 79%, Not yet',
      'Lesson name 2, Lesson 2 · 2 tries · 21 Dec, 80%, Passed',
    ]);
  });

  await check('the module quiz says its module; with two grades a lesson says it too', () => {
    open(learner({ quizzes: [quiz(1, { lesson: null })] }));
    assert.equal(sentences('teacher-quiz-row')[0], 'Module quiz, Adding · 2 tries · 21 Dec, 90%, Passed');
    open(learner({ modules: [mod('a', 0, 1), mod('b', 0, 1, false, 'g2')], quizzes: [quiz(3)] }));
    assert.equal(sentences('teacher-quiz-row')[0], 'Lesson name 3, Lesson 3 · Adding · 2 tries · 21 Dec, 90%, Passed');
  });

  await check('two quizzes of one lesson say their own names, in the language of the page', () => {
    const of = (lessonquizid: string, name: string | null, km?: string) => ({
      lessonquizid,
      lessonquizname: name,
      ...(km ? { translations: { km: { lessonquizname: km } } } : {}),
    });
    const quizzes = [
      quiz(1, { lessonquiz: of('q1', 'Warm up', 'ឡើងកម្ដៅ') }),
      quiz(1, { lessonquiz: of('q2', 'Check') }),
      quiz(2, { lessonquiz: of('q3', 'Only one') }),
      quiz(3, { lessonquiz: of('q4', null) }),
      quiz(3, { lessonquiz: of('q5', 'Named') }),
      quiz(4),
      quiz(4),
      quiz(5, { lesson: null, lessonquiz: null }),
    ];
    const seconds = () => sentences('teacher-quiz-row').map(x => x.split(', ')[1]);
    open(learner({ quizzes }));
    assert.deepEqual(seconds(), [
      'Warm up · Lesson 1 · 2 tries · 21 Dec',
      'Check · Lesson 1 · 2 tries · 21 Dec',
      'Lesson 2 · 2 tries · 21 Dec',
      'Lesson 3 · 2 tries · 21 Dec',
      'Named · Lesson 3 · 2 tries · 21 Dec',
      'Lesson 4 · 2 tries · 21 Dec',
      'Lesson 4 · 2 tries · 21 Dec',
      'Adding · 2 tries · 21 Dec',
    ]);
    const data = learner({ quizzes });
    const keys = quizRows(data, NOW, tt.en, 'en').map(row => row.key);
    assert.deepEqual(keys.slice(0, 3), ['q1', 'q2', 'q3'], 'the row is keyed by its quiz');
    assert.equal(new Set(keys).size, quizzes.length);
    state.language = 'km';
    open(data);
    assert.ok(seconds()[0].startsWith('ឡើងកម្ដៅ · '), seconds()[0]);
    assert.ok(seconds()[1].startsWith('Check · '), 'the base name without a translation');
    state.language = 'en';
  });

  await check("a quiz of another year keeps its year; the quiz's date in Khmer", () => {
    const quizzes = [quiz(1, { lasttry: noon(2025, 12, 21) }), quiz(2)];
    open(learner({ quizzes }));
    assert.deepEqual(
      sentences('teacher-quiz-row').map(x => x.split(', ')[1]),
      ['Lesson 1 · 2 tries · 21 Dec 2025', 'Lesson 2 · 2 tries · 21 Dec'],
    );
    state.language = 'km';
    open(learner({ quizzes }));
    const shown = sentences('teacher-quiz-row');
    assert.ok(shown[0].includes('21 ធ្នូ 2025'), shown[0]);
    assert.ok(shown[1].includes('21 ធ្នូ') && !shown[1].includes('2026'), shown[1]);
    state.language = 'en';
  });

  await check('no awards and no certificates: no headings', () => {
    open(learner());
    assert.ok(!shows('Awards'));
    assert.ok(!shows('Certificates'));
    assert.equal(byId('teacher-earned-row').length, 0);
    assert.ok(shows('Forgotten password? An admin can set a new one.'));
  });

  const level = (levelname: string | null) => ({ levelid: `a-${levelname}`, levelname, levelorder: 1 });
  const awards = [
    { earnedat: noon(2026, 12, 15), approximate: false, level: level('Adding') },
    { earnedat: noon(2026, 11, 2), approximate: true, level: level(null) },
  ];
  const certificate = (
    scope: 'level' | 'grade' | 'curriculum',
    name: string,
    km: Record<string, string>,
  ): TeacherLearnerAnswer['certificates'][number] => ({
    issuedat: noon(2026, 12, 20),
    scope,
    scopeid: scope,
    name,
    translations: { km },
  });
  const certificates = [
    certificate('level', 'Adding', { levelname: 'ការបូក' }),
    certificate('grade', 'Grade 1', { gradename: 'ថ្នាក់ទី១' }),
    certificate('curriculum', 'Numbers', { curriculumname: 'លេខ' }),
  ];

  await check('awards and certificates in English: an approximate date, a missing name, the three scopes', () => {
    open(learner({ awards, certificates }));
    assert.deepEqual(sentences('teacher-earned-row'), [
      'Adding, Earned 15 Dec 2026',
      'Module, Earned by 2 Nov 2026',
      'Adding, Module · Issued 20 Dec 2026',
      'Grade 1, Grade · Issued 20 Dec 2026',
      'Numbers, Programme · Issued 20 Dec 2026',
    ]);
  });

  await check('a certificate without a name says what it is about; an unknown kind is left out', () => {
    const nameless = (scope: 'level' | 'grade' | 'curriculum') => certificate(scope, '', {});
    const unknown = { ...certificate('level', 'Other', {}), scope: 'badge', scopeid: 'x' } as any;
    open(learner({ certificates: [nameless('level'), unknown, nameless('grade'), nameless('curriculum')] }));
    assert.deepEqual(sentences('teacher-earned-row'), [
      'Module, Module · Issued 20 Dec 2026',
      'Grade, Grade · Issued 20 Dec 2026',
      'Programme, Programme · Issued 20 Dec 2026',
    ]);
    open(learner({ certificates: [unknown] }));
    assert.ok(!shows('Certificates'), 'nothing left, so no heading');
  });

  await check('Khmer: the certificates take their translated names and Khmer type', () => {
    state.language = 'km';
    open(learner({ awards, certificates }));
    const rows = sentences('teacher-earned-row');
    assert.ok(rows[2].startsWith('ការបូក, ម៉ូឌុល'), rows[2]);
    assert.ok(rows[3].startsWith('ថ្នាក់ទី១, ថ្នាក់'), rows[3]);
    assert.ok(rows[4].startsWith('លេខ, កម្មវិធីសិក្សា'), rows[4]);
    const name = hosts((_p, type) => type === 'div').find(n => textsOf(n).join('') === 'លេខ' && n.props.style);
    assert.ok(name && JSON.stringify(name.props.style).includes('-km'), 'Khmer font on a Khmer name');
    assert.ok(shows('ម៉ូឌុល'));
    state.language = 'en';
  });

  await check('a Khmer name in an English page is set in Khmer type, in the header too', () => {
    const base = answers.learner().learner;
    open(learner({ learner: { ...base, firstname: 'សុខា' } }));
    assert.equal(header.title, 'សុខា');
    assert.equal(header.headerTitleStyle.fontFamily, 'font-semi-body-km');
    // Room below for the lowest Khmer signs, as the other header titles have.
    const room = khmerRoom((THEME.fontSizes as any).h4)!;
    assert.ok(room.paddingBottom > 0);
    assert.deepEqual(
      [header.headerTitleStyle.paddingBottom, header.headerTitleStyle.marginBottom],
      [room.paddingBottom, room.marginBottom],
    );
    open(learner());
    assert.equal(header.title, 'Testa');
    assert.equal(header.headerTitleStyle.fontFamily, 'font-semi-body-');
    assert.equal(header.headerTitleStyle.paddingBottom, undefined);
  });

  await check('the header title grows with the system\'s text as the shell\'s titles do, up to 1.3 times', () => {
    const base = answers.learner().learner;
    const size = (THEME.fontSizes as any).h4;
    const held = state.window;
    for (const [fontScale, times] of [[1, 1], [1.3, 1.3], [2, 1.3]]) {
      state.window = { width: 390, height: 800, fontScale };
      for (const firstname of ['សុខា', 'Testa']) {
        open(learner({ learner: { ...base, firstname } }));
        const khmer = firstname !== 'Testa';
        // Below 1.3 the room follows the system's size by itself.
        const room = khmer ? khmerRoom(size * times, undefined, 1, times === 1) : undefined;
        const { fontSize, paddingBottom, marginBottom } = header.headerTitleStyle;
        assert.deepEqual(
          { fontSize, paddingBottom, marginBottom },
          { fontSize: size * times, paddingBottom: room?.paddingBottom, marginBottom: room?.marginBottom },
          `${firstname} at ${fontScale}`,
        );
      }
    }
    state.window = held;
  });

  await check('the header is told again for a new text size or colour, and for nothing else', () => {
    const size = (THEME.fontSizes as any).h4;
    const held = { window: state.window, colors: (THEME as any).colors };
    state.window = { width: 390, height: 800, fontScale: 1 };
    open(learner());
    const redraw = () => act(() => r.update(h(LearnerScreen)));
    titles.length = 0;
    redraw();
    assert.equal(titles.length, 0, 'nothing changed');
    state.window = { width: 390, height: 800, fontScale: 1.3 };
    redraw();
    assert.equal(titles.length, 1, 'the text size');
    assert.equal(header.headerTitleStyle.fontSize, size * 1.3);
    (THEME as any).colors = { ...held.colors, customHeaderTitle: '#123456' };
    redraw();
    assert.equal(titles.length, 2, 'the colour');
    assert.equal(header.headerTitleStyle.color, '#123456');
    redraw();
    assert.equal(titles.length, 2, 'nothing changed');
    (THEME as any).colors = held.colors;
    state.window = held.window;
  });

  await check('no first name: the username is the title', () => {
    const base = answers.learner().learner;
    open(learner({ learner: { ...base, firstname: '' } }));
    assert.equal(header.title, 'testa.k');
  });

  await check('loading: blocks, spoken as Loading; the title is the kept name, else "Learners"', () => {
    kept = {};
    open(undefined, { loading: true });
    assert.ok(shows('Loading'));
    assert.equal(header.title, 'Learners');
    kept = { classes: answers.classes(), 'overview/s1': answers.overview('s1') };
    open(undefined, { loading: true });
    assert.equal(header.title, 'Testa');
    studentid = 'st2';
    open(undefined, { loading: true });
    assert.equal(header.title, 'Learners', 'a learner who is not in the kept class');
    studentid = 'st1';
    kept = {};
  });

  await check('a learner who is gone: Back and no Retry; Back goes back', () => {
    went = [];
    open(undefined, { unavailable: 'unavailable', gone: true });
    assert.equal(byId('teacher-unavailable-retry').length, 0);
    press('teacher-unavailable-back');
    assert.deepEqual(went, ['/teacher/learners']);
  });

  await check('nothing to show without a connection: Retry and Back', () => {
    open(undefined, { unavailable: 'needsConnection' });
    assert.equal(byId('teacher-unavailable-retry').length, 1);
    assert.equal(byId('teacher-unavailable-back').length, 1);
  });

  await check('a kept answer that could not be asked for again stays, with the note', () => {
    open(learner(), { stale: true });
    assert.equal(byId('teacher-saved-note').length, 1);
    assert.ok(shows('testa.k · Class 1A'));
  });

  await check('another learner starts new: title, scroll position and "Show all"', () => {
    const base = answers.learner().learner;
    const quizzes = Array.from({ length: 11 }, (_, i) => quiz(i + 1));
    open(learner({ quizzes }));
    press('teacher-quiz-show-all');
    assert.equal(byId('teacher-quiz-row').length, 11);
    const before = scrollers;
    studentid = 'st2';
    titles.length = 0;
    answer = answered(learner({ quizzes, learner: { ...base, studentid: 'st2', firstname: 'Other' } }));
    act(() => r.update(h(LearnerScreen)));
    assert.equal(byId('teacher-quiz-row').length, 10);
    assert.equal(scrollers, before + 1, 'a new scroller, at the top');
    assert.deepEqual(titles, ['Other']);
    // While the next one loads, the title is not the one before.
    studentid = 'st3';
    answer = answered(undefined as never, { loading: true });
    act(() => r.update(h(LearnerScreen)));
    assert.equal(header.title, 'Learners');
    studentid = 'st1';
  });

  await check('two columns on a wide window, one on a phone', () => {
    const direction = () => RN.StyleSheet.flatten(byId('teacher-learner-columns')[0].props.style)?.flexDirection;
    wide = true;
    open(learner());
    assert.equal(direction(), 'row');
    wide = false;
    open(learner());
    assert.notEqual(direction(), 'row');
  });

  await check('a full page in both designs and both languages: every text is there', () => {
    const base = answers.learner().learner;
    for (const look of ['kids', 'corporate'] as const)
      for (const language of ['en', 'km'] as const) {
        design(look);
        state.language = language;
        open(
          learner({
            learner: { ...base, lastactive: ago(1) },
            reasons: [{ reason: 'not_started' }],
            modules: [mod('a', 1, 1, true)],
            quizzes: Array.from({ length: 11 }, (_, i) => quiz(i + 1)),
            awards,
            certificates,
          }),
        );
        const headings = hosts(p => p.role === 'heading').map(n => textsOf(n).join(''));
        for (const key of ['teacher.learner.modules', 'teacher.learner.quizzes', 'awards.title', 'certificates.title'])
          assert.ok(headings.includes(tt[language](key)), `${look} ${language} ${key}`);
        assert.ok(shows(tt[language]('teacher.learner.password')));
        assert.ok(shows(tt[language]('teacher.reason.notStarted')));
      }
    state.language = 'en';
    design('corporate');
  });

  /** What a row shows, without the sentence that is only spoken. */
  const shown = (id: string) => byId(id).map(n => textsOf(n).slice(0, -1));
  /** The style of the shown text that reads exactly this. */
  const styleOf = (text: string) =>
    JSON.stringify(
      hosts(p => p.style && !p['aria-hidden'])
        .find(n => n.children.length === 1 && n.children[0] === text)!.props.style,
    );

  await check('a module row shows its name, its lessons and "Done"', () => {
    open(learner({ modules: [mod('a', 4, 4, true), mod('b', 1, 4)] }));
    assert.deepEqual(shown('teacher-module-row'), [
      ['1', 'Module a', '4 of 4 lessons', 'Done'],
      ['2', 'Module b', '1 of 4 lessons'],
    ]);
  });

  await check('a quiz row shows its title, its second line, the percent and the tag', () => {
    open(learner({ quizzes: [quiz(1, { best: 60, passed: false })] }));
    assert.deepEqual(shown('teacher-quiz-row'), [
      ['Lesson name 1', 'Lesson 1 · 2 tries · 21 Dec', '60%', 'Not yet'],
    ]);
  });

  await check('the card: each reason is spoken, has its own icon, and the bar has the share', () => {
    const base = answers.learner().learner;
    const level = { levelid: 'lv', levelname: 'y', levelorder: 1 };
    open(
      learner({
        totals: { lessonsCompleted: 3, lessonsTotal: 12 },
        learner: { ...base, lastactive: ago(9) },
        reasons: [
          { reason: 'stuck', level, lesson: null, tries: 3, best: 60 },
          { reason: 'inactive', days: 9 },
          { reason: 'not_started' },
        ],
      }),
    );
    const spoken = sentences('teacher-learner-summary')[0];
    for (const line of within('teacher-learner-reason')) assert.ok(spoken.includes(line), line);
    assert.deepEqual(
      byId('teacher-learner-reason').map(n => n.find(x => x.type === ('icon' as any)).props.name),
      ['refresh', 'schedule', 'radio-button-unchecked'],
    );
    // What the bar is given: the share of the lessons done.
    const bars = r.root.findAll(n => typeof n.type !== 'string' && n.props.progress !== undefined);
    assert.deepEqual(bars.map(n => n.props.progress), [0.25]);
  });

  await check("the header's name: the answer's before the kept one; kept from the chosen class", () => {
    const other = answers.overview('s2');
    other.learners = other.learners.map(l => ({ ...l, studentid: 'st1', firstname: 'Elsewhere' }));
    const classes = answers.classes();
    classes.classes = ['s1', 's2'].map(id => ({ standardid: id, standardname: id, learners: 1 }));
    kept = { classes, 'overview/s1': answers.overview('s1'), 'overview/s2': other };
    chosenClass = 's2';
    open(undefined, { loading: true });
    assert.equal(header.title, 'Elsewhere');
    const base = answers.learner().learner;
    open(learner({ learner: { ...base, firstname: 'Fresh' } }));
    assert.equal(header.title, 'Fresh');
    chosenClass = 's1';
    kept = {};
  });

  await check('a Khmer module or lesson name on an English page is set in Khmer type', () => {
    open(
      learner({
        modules: [{ ...mod('a', 0, 1), levelname: 'ការបូក' }, mod('b', 0, 1)],
        quizzes: [
          quiz(1, { lesson: { lessonid: 'l1', lessonname: 'មេរៀន', lessonorder: 1 } }),
          quiz(2),
        ],
      }),
    );
    for (const name of ['ការបូក', 'មេរៀន']) assert.ok(styleOf(name).includes('-km'), name);
    for (const name of ['Module b', 'Lesson name 2']) assert.ok(!styleOf(name).includes('-km'), name);
  });

  done();
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
