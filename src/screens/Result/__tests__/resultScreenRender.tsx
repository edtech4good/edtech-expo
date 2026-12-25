/**
 * The result screen after a lesson quiz and after a module quiz: the line
 * under the headline names the lesson only for a lesson, and Finish goes back
 * (or, with nothing to go back to, to the lessons of the lesson, or the module
 * screen of the level).
 *
 * Then the same screen in the kids design: each band's words and numbers, the
 * picture, the header role, and Finish.
 *
 * Renders the REAL ResultScreen and CorporateResult over react-native-web
 * (see src/components/ui/__tests__/a11yHarness.ts).
 *
 * Plain script run by `tsx` (package.json `test:modulequiz`). Exits non-zero
 * on the first failure.
 */
import { act, assert, check, done, extra, h, hostWithText, isHeading, isHidden, render, services, state } from '../../../components/ui/__tests__/a11yHarness';
import type { ReactTestRenderer } from '../../../components/ui/__tests__/a11yHarness';

const world: { params: Record<string, string>; canGoBack: boolean; calls: unknown[] } = {
  params: {},
  canGoBack: true,
  calls: [],
};
const base = extra['expo-router'] as any;
extra['expo-router'] = {
  ...base,
  router: {
    navigate: () => undefined,
    back: () => world.calls.push('back'),
    replace: (to: unknown) => world.calls.push(['replace', to]),
  },
  useLocalSearchParams: () => world.params,
  useNavigation: () => ({ setOptions: () => undefined, canGoBack: () => world.canGoBack, addListener: () => () => undefined }),
};
// Each picture is its own name, so a test can tell which one is drawn.
extra['@/assets'] = { __esModule: true, Images: new Proxy({}, { get: (_t, k) => String(k) }) };
// What the two data hooks answer; the screen binds the hooks once, so a check
// changes what they read.
const LESSON_SELECTION = {
  course: { gradename: 'Grade One' },
  unit: { levelname: 'Level A' },
  lesson: { lessonid: 'ls-old', lessonname: 'Counting' },
};
const data: { selection: object; result: object } = {
  selection: LESSON_SELECTION,
  result: { hasPassed: true, maxScore: 5, percentage: 80, score: 4 },
};
services.useSelection = () => data.selection;
services.useResult = () => ({ result: data.result });

const textsOf = (r: ReactTestRenderer) =>
  r.root.findAll(n => typeof n.type === 'string' && n.children.length === 1 && typeof n.children[0] === 'string').map(n => n.children[0] as string);
const Screen = () => h(require('../ResultScreen').default);

check('a lesson quiz result names grade, level and lesson', () => {
  world.params = {};
  const r = render(h(Screen));
  assert.ok(textsOf(r).includes('Grade One · Level A · Counting'));
});

check('a module quiz result stops at the level, not the lesson still selected', () => {
  world.params = { kind: 'level', levelid: 'L1' };
  const r = render(h(Screen));
  assert.ok(textsOf(r).includes('Grade One · Level A'));
  assert.ok(!textsOf(r).some(t => t.includes('Counting')));
});

check('Finish goes back when it can; with nothing to go back to, a lesson quiz opens its lesson and a module quiz its level', () => {
  const press = (params: Record<string, string>, canGoBack: boolean) => {
    world.params = params;
    world.canGoBack = canGoBack;
    world.calls = [];
    const r = render(h(Screen));
    const button = r.root.findAll(n => typeof n.type !== 'string' && n.props?.label === 'screen.result.finishButton')[0];
    assert.ok(button, 'a Finish button');
    button.props.onPress();
    return world.calls;
  };
  assert.deepEqual(press({}, true), ['back']);
  assert.deepEqual(press({ kind: 'level', levelid: 'L1' }, true), ['back']);
  assert.deepEqual(press({}, false), [['replace', { pathname: '/home/lessons', params: { lessonid: 'ls-old' } }]]);
  assert.deepEqual(press({ kind: 'level', levelid: 'L1' }, false), [['replace', { pathname: '/home/levels', params: { levelid: 'L1' } }]]);
  assert.deepEqual(press({ kind: 'level' }, false), [['replace', { pathname: '/home/levels', params: undefined }]]);
});

// ------------------------------------------------------------------ kids
const ANIMALS = ['CharacterOne', 'CharacterTwo', 'CharacterThree', 'CharacterFour', 'CharacterFive', 'CharacterSix'];
const kids = (result: { hasPassed: boolean; maxScore: number; percentage: number; score: number }) => {
  state.isCorporate = false;
  world.params = {};
  world.canGoBack = true;
  data.result = result;
  return render(h(Screen));
};
const PASSED = { hasPassed: true, maxScore: 6, percentage: 83.3333, score: 5 };
const CLOSE = { hasPassed: false, maxScore: 3, percentage: 66.6667, score: 2 };
const FAR = { hasPassed: false, maxScore: 3, percentage: 0, score: 0 };
const picture = (r: ReactTestRenderer) => {
  const found = r.root.findAll(n => n.type === 'img' && n.props.testID === 'result-picture');
  assert.equal(found.length, 1, 'one result picture');
  return found[0];
};
const finishButton = (r: ReactTestRenderer) =>
  r.root.findAll(n => typeof n.type !== 'string' && n.props?.label === 'screen.result.finishButton')[0];

for (const [band, result, percent] of [
  ['passed', PASSED, '83%'],
  ['close', CLOSE, '67%'],
  ['far', FAR, '0%'],
] as const) {
  check(`kids, ${band}: headline as a header, whole-number percentage, score line, on a card`, () => {
    const r = kids(result);
    assert.ok(isHeading(hostWithText(r, `corporate.result.${band}Title`)));
    const texts = textsOf(r);
    assert.ok(texts.includes(percent), `percentage ${percent} in ${texts.join(' | ')}`);
    assert.ok(!texts.some(t => /\d\.\d+%/.test(t)), 'no decimals');
    assert.ok(texts.includes(`corporate.result.score{"score":${result.score},"max":${result.maxScore}}`));
    assert.ok(r.root.findAll(n => typeof n.type === 'string' && n.props['data-testid'] === 'result-card').length === 1, 'a card');
    assert.ok(finishButton(r), 'a Finish button');
  });
}

check('kids: a pass shows the happy picture, otherwise an animal that stays for the mount; never the sad face', () => {
  const passed = picture(kids(PASSED));
  assert.equal(passed.props.source, 'CorrectExpression');
  assert.ok(isHidden(passed), 'hidden from screen readers');
  for (const result of [CLOSE, FAR]) {
    for (let i = 0; i < 20; i += 1) {
      const r = kids(result);
      const source = picture(r).props.source;
      assert.ok(ANIMALS.includes(source), `an animal, not ${source}`);
      act(() => r.update(h(Screen)));
      act(() => r.update(h(Screen)));
      assert.equal(picture(r).props.source, source, 'same animal after a re-render');
    }
  }
});

check('kids: a module quiz names the level, never the lesson selected before', () => {
  data.selection = {
    course: { gradename: 'ថ្នាក់ទី១', textLanguage: { gradename: 'km' } },
    unit: { levelname: 'កម្រិត ក', textLanguage: { levelname: 'km' } },
    lesson: { lessonid: 'ls-old', lessonname: 'រាប់ដល់ដប់', textLanguage: { lessonname: 'km' } },
  };
  state.isCorporate = false;
  world.params = { kind: 'level', levelid: 'L1' };
  data.result = CLOSE;
  const r = render(h(Screen));
  assert.ok(textsOf(r).includes('ថ្នាក់ទី១ · កម្រិត ក'));
  assert.ok(!textsOf(r).some(t => t.includes('រាប់ដល់ដប់')));
});

check('kids: Khmer names keep Khmer typography under an English interface', () => {
  const r = kids(FAR);
  const line = r.root.findAll(n => typeof n.type !== 'string' && n.props?.textLanguage === 'km');
  assert.ok(line.length > 0, 'the line is told it is Khmer');
  assert.ok(line.every(n => n.props.children === 'ថ្នាក់ទី១ · កម្រិត ក · រាប់ដល់ដប់'));
  data.selection = LESSON_SELECTION;
  const english = kids(FAR);
  assert.equal(english.root.findAll(n => n.props?.textLanguage === 'km').length, 0);
});

check('kids: Finish goes back when it can, and to the module when it cannot', () => {
  const press = (params: Record<string, string>, canGoBack: boolean) => {
    const r = kids(CLOSE);
    world.params = params;
    world.canGoBack = canGoBack;
    act(() => r.update(h(Screen)));
    world.calls = [];
    finishButton(r).props.onPress();
    return world.calls;
  };
  assert.deepEqual(press({}, true), ['back']);
  assert.deepEqual(press({ kind: 'level', levelid: 'L1' }, false), [['replace', { pathname: '/home/levels', params: { levelid: 'L1' } }]]);
});

check('corporate draws no card and no kids picture', () => {
  state.isCorporate = true;
  world.params = {};
  const r = render(h(Screen));
  assert.equal(r.root.findAll(n => n.props?.testID === 'result-picture' || n.props?.testID === 'result-card').length, 0);
});

done();
