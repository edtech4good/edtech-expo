/**
 * The header bar of the module, lesson and quiz screens
 * (app/(app)/(home)/home/_layout.tsx), read off the options the stack is
 * given, in both designs.
 *
 * Plain script run by `tsx` (package.json `test:kidslesson`).
 */
import {
  assert,
  check,
  done,
  extra,
  h,
  Pass,
  render,
  services,
  state,
} from '../../../components/ui/__tests__/a11yHarness';

const screens: Record<string, any> = {};
let screenOptions: any;
const Stack: any = (p: any) => {
  screenOptions = p.screenOptions;
  return p.children;
};
Stack.Screen = (p: { name: string; options?: unknown }) => {
  screens[p.name] = p.options;
  return null;
};
extra['expo-router'] = { ...(extra['expo-router'] as object), Stack };
extra['@/redux/slices'] = { ...(extra['@/redux/slices'] as object), getResourcePath: () => 'path' };
const BackButton = () => null;
extra['@/components'] = { __esModule: true, BackButton, DrawerButton: Pass, LearnerBackButton: Pass };
let drawer = true;
services.useNavShell = () => ({ isDrawer: drawer });

const draw = (isCorporate: boolean) => {
  state.isCorporate = isCorporate;
  drawer = !isCorporate;
  render(h(require('../../../../app/(app)/(home)/home/_layout').default));
};
const levels = (from?: string) => screens.levels({ route: { params: from ? { from } : {} } });

check('module and lesson screens have no title text in the bar, in both designs', () => {
  for (const corporate of [false, true]) {
    draw(corporate);
    for (const options of [levels(), levels('library'), screens['lessons/index']]) {
      assert.equal(typeof options.headerTitle, 'function', `corporate=${corporate}`);
      assert.equal(options.headerTitle(), null);
    }
    // Still set: native uses it, though the bar draws no text.
    assert.equal(levels().title, 'screen.level.header');
    assert.equal(levels('library').title, 'screen.level.header');
  }
});

check('the back and menu buttons stay in the kids bar', () => {
  draw(false);
  assert.equal(typeof screenOptions.headerRight, 'function');
  assert.equal(levels('library').headerLeft().props.onPress instanceof Function, true);
  assert.equal(typeof levels().headerLeft, 'function');
  assert.equal(typeof screens['lessons/index'].headerLeft, 'function');
  assert.equal(levels().headerRight, undefined);
});

check('the quiz fallback title is the interface\'s word in both designs', () => {
  for (const corporate of [false, true]) {
    draw(corporate);
    assert.equal(screens['quizzes/[id]'].title, 'screen.lesson.quizTitle');
  }
});

done();
