/**
 * Which picture each kids card shows, which uploaded picture it asks for, and
 * how much room that one has: the REAL lists of subjects, courses, modules and
 * lessons and the library, drawn over react-native-web (see
 * src/components/ui/__tests__/a11yHarness.ts) with the real lists of
 * constants/CardColor.ts, every picture standing in under its own name.
 *
 * Plain script run by `tsx` (package.json `test:kidspictures`). Exits non-zero
 * on the first failure.
 */
import { assert, check, done, extra, h, isHidden, real, render, RN, services, state, THEME } from '../ui/__tests__/a11yHarness';
import kidsTokens from '../../themes/tokens/kids';

state.isCorporate = false;
Object.assign(THEME, kidsTokens, {
  breakpoints: { DEFAULT_MIN_WIDTH: 768, SIDEBAR_MIN_WIDTH: 1280 },
  layouts: { ...THEME.layouts, tiny: 4, small: 8, medium: 12, large: 16, xlarge: 24 },
  fontSizes: { ...THEME.fontSizes, h4: 28, h6: 20 },
});

// One more card than either list has pictures, so that the wrap shows too.
const COUNT = 9;
const cardsOf = <T,>(make: (n: number) => T): T[] => Array.from({ length: COUNT }, (_, i) => make(i + 1));
const unit = (n: number) => ({
  levelid: `L${n}`,
  levelname: `ថ្នាក់ ${n}`,
  leveldescription: 'ពាក្យថ្មី។',
  gradeid: 'G1',
  textLanguage: { levelname: 'km' },
  lessons: [],
});
const lesson = (n: number) => ({
  lessonid: `ls${n}`,
  lessonname: `មេរៀន ${n}`,
  lessondescription: 'ពាក្យថ្មី។',
  lessonorder: n,
  completed: false,
  textLanguage: { lessonname: 'km' },
});

extra['@/assets'] = {
  __esModule: true,
  Images: new Proxy({}, { get: (_, name) => ({ uri: String(name) }) }),
  Drawings: { NeedsConnection: (p: any) => h('svg', { ...p, id: 'NeedsConnection' }) },
};
extra['@/redux/slices'] = {
  ...(extra['@/redux/slices'] as object),
  getSelectedTheme: () => 'kids',
  getSelectedCourse: () => ({ gradeid: 'G1' }),
  getSelectedSubject: () => ({ curriculumid: 'C1' }),
  SelectionActions: {},
};
extra['@/utils'] = {
  ...(extra['@/utils'] as object),
  KeyExtractorHelper: (_: unknown, i: number) => String(i),
  getRemoteResourceUrl: (name: string) => `https://media.test/${name}`,
};
extra['@/assets_edtech'] = { __esModule: true, Icons: { Bush: () => null } };
// An uploaded picture, and the corporate grid as the uploaded pictures on it.
const Uploaded = (p: any) => h('uploaded', p);
extra['expo-image'] = { __esModule: true, Image: Uploaded };
const CorporateCardGrid = (p: any) =>
  p.items.map((item: any) => h(Uploaded, { key: item.key, source: item.imageSource }));
extra['@/transforms/Content'] = { __esModule: true, carryContent: () => ({}) };
const CARDS: Record<string, unknown> = {
  ProgressCard: real('../../ProgressCard'),
  DashboardCard: real('../../DashboardCard'),
  CorporateCardGrid,
};
extra['@/components'] = new Proxy(extra['@/components'] as any, {
  get: (target, name: string) => CARDS[name] ?? target[name],
});
const LIBRARY = {
  // Two grades: the pictures go on counting across them.
  curricula: [
    { curriculumid: 'C1', grades: [{ gradeid: 'G1', levels: cardsOf(unit).slice(0, 2) }, { gradeid: 'G2', levels: cardsOf(unit).slice(2) }] },
  ],
  isLoading: false,
  isEmpty: false,
  isUnavailable: false,
  hasEntry: true,
};
let library = LIBRARY;
Object.assign(services, {
  useFont: require('../../services/hooks/useFont').default,
  useFontForText: () => () => 'f',
  useTypeRole: require('../../services/hooks/useTypeRole').default,
  useSubject: () => ({
    fetch: () => undefined,
    subjects: cardsOf(n => ({ curriculumid: `C${n}`, curriculumname: `មុខវិជ្ជា ${n}` })),
    selectSubject: async () => undefined,
  }),
  useCourse: () => ({
    fetch: () => undefined,
    clear: () => undefined,
    courses: cardsOf(n => ({ gradeid: `G${n}`, gradename: `ថ្នាក់ទី ${n}` })),
    selectCourse: async () => undefined,
  }),
  useUnit: () => ({ fetch: () => undefined, clear: () => undefined, units: cardsOf(unit), selectUnit: async () => undefined }),
  useLibrary: () => library,
  useLevel: () => ({
    fetch: () => undefined,
    clear: () => undefined,
    selectLesson: async () => undefined,
    lessons: cardsOf(lesson),
    lessonsLoadedFor: 'L1',
  }),
  useLevelSteps: () => ({
    stepsFor: () => undefined,
    lessonQuizUnsyncedFor: () => false,
    moduleQuiz: { questionCount: 3, status: 'todo', unsynced: false },
  }),
});

const { ModulePictures, LessonPictures } = require('../../constants/CardColor');
const names = (list: { uri: string }[]) => list.map(p => p.uri);
/** The pictures on the cards of a screen, in order. */
const picturesOn = (path: string): string[] =>
  render(h(require(path).default))
    .root.findAll(n => n.type === 'img' && !!n.props.source?.uri)
    .map(n => n.props.source.uri);
/** The uploaded pictures a screen asks for, in order. */
const askedOn = (path: string): string[] =>
  render(h(require(path).default))
    .root.findAll(n => (n.type as string) === 'uploaded')
    .map(n => n.props.source.uri.replace('https://media.test/', ''));
/** The room each uploaded picture fills on its card: the sized box around it. */
const roomsOn = (path: string): [unknown, unknown][] =>
  render(h(require(path).default))
    .root.findAll(n => (n.type as string) === 'uploaded')
    .map(n => {
      const style = (box: any) => RN.StyleSheet.flatten(box.props.style) ?? {};
      let box: any = n.parent;
      while (box.type !== RN.View || !style(box).width) box = box.parent;
      return [style(box).width, style(box).height];
    });
const byPosition = (list: { uri: string }[]) => cardsOf(n => names(list)[(n - 1) % list.length]);

check('the module list: each card has the module picture of its position', () => {
  assert.deepEqual(picturesOn('../../screens/UnitSelection/UnitSelectionScreen'), byPosition(ModulePictures));
});
check('the library: the same module pictures, counted across the grades', () => {
  assert.deepEqual(picturesOn('../../screens/Library/LibraryScreen'), byPosition(ModulePictures));
});
check('the library with no modules: one picture for no connection, another for nothing there', () => {
  for (const [why, name] of [['isUnavailable', 'NeedsConnection'], ['isEmpty', 'NothingHere']]) {
    library = { ...LIBRARY, curricula: [], hasEntry: false, [why]: true };
    const r = render(h(require('../../screens/Library/LibraryScreen').default));
    const pictures = r.root.findAll(n => n.type === 'img' || n.type === 'svg');
    assert.deepEqual(pictures.map(n => n.props.id ?? n.props.source.uri), [name]);
    assert.ok(r.root.findAll(isHidden).some(n => n.findAll(p => p === pictures[0]).length === 1), 'in a hidden box');
  }
  library = LIBRARY;
});
check('a module: each lesson has the lesson picture of its position, and the module quiz has a course animal', () => {
  const shown = picturesOn('../../screens/LevelSelection/LevelSelectionScreen');
  assert.deepEqual(shown.slice(0, COUNT), byPosition(LessonPictures));
  assert.deepEqual(shown.slice(COUNT), ['CharacterFive']);
});

for (const [what, path, name] of [
  ['subject', '../../screens/SubjectSelection/SubjectSelectionScreen', 'curriculum-C'],
  ['course', '../../screens/CourseSelection/CourseSelectionScreen', 'grade-G'],
  ['module', '../../screens/UnitSelection/UnitSelectionScreen', 'level-L'],
]) {
  check(`each ${what} card asks for the picture its school uploaded, the one the corporate card asks for`, () => {
    const wanted = cardsOf(n => `${name}${n}.jpg`);
    assert.deepEqual(askedOn(path), wanted);
    state.isCorporate = true;
    assert.deepEqual(askedOn(path), wanted);
    state.isCorporate = false;
  });
}
check('each card of the library asks for the picture of its module', () => {
  assert.deepEqual(askedOn('../../screens/Library/LibraryScreen'), cardsOf(n => `level-L${n}.jpg`));
});
check('a module: each lesson card asks for the picture of its lesson, the module quiz for none', () => {
  assert.deepEqual(askedOn('../../screens/LevelSelection/LevelSelectionScreen'), cardsOf(n => `lesson-ls${n}.jpg`));
});
check('an uploaded picture is as wide as a subject or course card, and a square on a module or lesson card', () => {
  // The animals of the wide cards are 108 across: a photo would be cut to a strip.
  for (const path of ['../../screens/SubjectSelection/SubjectSelectionScreen', '../../screens/CourseSelection/CourseSelectionScreen'])
    assert.deepEqual(roomsOn(path), cardsOf(() => ['100%', 182]), path);
  for (const path of ['../../screens/UnitSelection/UnitSelectionScreen', '../../screens/LevelSelection/LevelSelectionScreen', '../../screens/Library/LibraryScreen']) {
    const rooms = roomsOn(path);
    assert.equal(rooms.length, COUNT, path);
    assert.ok(rooms.every(([width, height]) => typeof width === 'number' && width === height), path);
  }
});

done();
