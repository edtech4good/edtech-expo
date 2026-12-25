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

/** What the bar draws on the left of the result page: the page's own option, else the stack's. */
const resultLeft = (canGoBack: boolean) => {
  // Merged as React Navigation does (Object.assign): a `headerLeft: undefined`
  // written on the page replaces the stack's, and Android draws its own arrow.
  const { headerLeft } = Object.assign({}, screenOptions, screens.result);
  return headerLeft?.({ canGoBack });
};

check('the result page: the labelled back button on native, nothing on the web, in both designs', () => {
  for (const corporate of [false, true]) {
    for (const os of ['android', 'ios']) {
      state.os = os;
      draw(corporate);
      assert.equal(resultLeft(true)?.type, BackButton, `${os} corporate=${corporate}`);
      // Where the arrow goes is the button's own default: back.
      assert.equal(resultLeft(true).props.onPress, undefined);
      assert.equal(resultLeft(false), null);
    }
    state.os = 'web';
    draw(corporate);
    assert.equal(typeof screens.result.headerLeft, 'function', 'web draws its own nothing');
    assert.equal(resultLeft(true), null);
    assert.equal(resultLeft(false), null);
  }
});

check('the quiz fallback title is the interface\'s word in both designs', () => {
  for (const corporate of [false, true]) {
    draw(corporate);
    assert.equal(screens['quizzes/[id]'].title, 'screen.lesson.quizTitle');
  }
});

done();
