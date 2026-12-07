/**
 * The result screen after a lesson quiz and after a module quiz: the line
 * under the headline names the lesson only for a lesson, and Finish goes back
 * (or, with nothing to go back to, to the lessons of the lesson, or the module
 * screen of the level).
 *
 * Renders the REAL ResultScreen and CorporateResult over react-native-web
 * (see src/components/ui/__tests__/a11yHarness.ts).
 *
 * Plain script run by `tsx` (package.json `test:modulequiz`). Exits non-zero
 * on the first failure.
 */
import { assert, check, done, extra, h, render, services } from '../../../components/ui/__tests__/a11yHarness';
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
services.useSelection = () => ({
  course: { gradename: 'Grade One' },
  unit: { levelname: 'Level A' },
  lesson: { lessonid: 'ls-old', lessonname: 'Counting' },
});
services.useResult = () => ({ result: { hasPassed: true, maxScore: 5, percentage: 80, score: 4 } });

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

done();
