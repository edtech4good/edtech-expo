/**
 * The result screen after a lesson quiz and after a module quiz: the line
 * under the headline names the lesson only for a lesson, and Finish goes back
 * (or, with nothing to go back to, to the lessons of the lesson, or the module
 * screen of the level).
 *
 * Then the same screen in the kids design: each band's words and numbers, the
 * picture, the header role, Finish, and the layout at other window sizes.
 *
 * Renders the REAL ResultScreen and CorporateResult over react-native-web
 * (see src/components/ui/__tests__/a11yHarness.ts).
 *
 * Plain script run by `tsx` (package.json `test:modulequiz`). Exits non-zero
 * on the first failure.
 */
import Module from 'node:module';
import { act, assert, check, done, extra, h, hostWithText, isHeading, isHidden, render, RN, services, state, THEME } from '../../../components/ui/__tests__/a11yHarness';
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
// The harness fixes the window at 390x800; a check here sets its own.
const windowSize = { width: 390, height: 800 };
const anyModule = Module as any;
const harnessLoad = anyModule._load;
anyModule._load = function (request: string, ...rest: unknown[]) {
  const loaded = harnessLoad.call(this, request, ...rest);
  if (request !== 'react-native') return loaded;
  return new Proxy(loaded, {
    get: (target, k) => (k === 'useWindowDimensions' ? () => ({ ...windowSize }) : target[k]),
  });
};
// Stand-ins that can be found: corporate's mascot and the kids scenery.
extra['./ResultIllustration'] = {
  __esModule: true,
  default: () => h('img', { testID: 'corporate-mascot' }),
  // Kids must not depend on corporate's mascot file, so it is absent there.
  hasResultIllustration: () => state.isCorporate,
  MASCOT_GAP: 8,
};
const components = extra['@/components'] as any;
extra['@/components'] = new Proxy(components, {
  get: (target, name) => (name === 'DefaultBackgroundImage' ? () => h('img', { testID: 'scenery' }) : target[name]),
});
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

// ------------------------------------------------------------ window sizes
const flat = (n: any) => RN.StyleSheet.flatten(n.props?.style) ?? {};
const byId = (r: ReactTestRenderer, id: string) => r.root.findAll(n => typeof n.type === 'string' && n.props.testID === id);
const at = <T,>(width: number, height: number, fn: () => T): T => {
  Object.assign(windowSize, { width, height });
  try {
    return fn();
  } finally {
    Object.assign(windowSize, { width: 390, height: 800 });
  }
};
const corporate = (result: typeof PASSED) => {
  state.isCorporate = true;
  world.params = {};
  data.result = result;
  return render(h(Screen));
};
/** Whether some row holds both the picture and the headline. */
const sideBySide = (r: ReactTestRenderer, pictureId: string) =>
  r.root.findAll(
    n =>
      flat(n).flexDirection === 'row' &&
      n.findAll(c => c.type === 'img' && c.props.testID === pictureId).length > 0 &&
      n.findAll(c => c.props?.accessibilityRole === 'header').length > 0,
  ).length > 0;

check('a short, wide window puts the picture beside the words in both designs', () => {
  for (const [width, height] of [[844, 390], [480, 499]]) {
    at(width, height, () => {
      assert.ok(sideBySide(kids(CLOSE), 'result-picture'), `kids at ${width}x${height}`);
      assert.ok(sideBySide(corporate(CLOSE), 'corporate-mascot'), `corporate at ${width}x${height}`);
    });
  }
  assert.ok(!sideBySide(kids(CLOSE), 'result-picture'), 'kids stacks at 390x800');
  assert.ok(!sideBySide(corporate(CLOSE), 'corporate-mascot'), 'corporate stacks at 390x800');
});

check('a short, narrow window stacks in kids; corporate keeps to the height alone', () => {
  for (const width of [360, 479]) {
    at(width, 499, () => {
      assert.ok(!sideBySide(kids(CLOSE), 'result-picture'), `kids at ${width}`);
      assert.ok(sideBySide(corporate(CLOSE), 'corporate-mascot'), `corporate at ${width}`);
    });
  }
});

check('the kids picture is 160 stacked, smaller under 800 high, 112 beside the card', () => {
  const size = (width: number, height: number) =>
    at(width, height, () => {
      const style = flat(picture(kids(CLOSE)));
      assert.equal(style.width, style.height);
      return style.height;
    });
  assert.equal(size(390, 800), 160);
  assert.equal(size(360, 799), 96);
  assert.equal(size(360, 499), 96);
  assert.equal(size(844, 390), 112);
});

check('Finish is as wide as the card under 768, and capped at 360 from there and in corporate', () => {
  const widest = (r: ReactTestRenderer) => flat(r.root.findAll(n => n.props?.testID === 'finish-slot')[0]).maxWidth;
  const cardWidest = (r: ReactTestRenderer) => flat(r.root.findAll(n => n.props?.testID === 'result-card')[0]).maxWidth;
  for (const [width, height] of [[390, 800], [667, 375], [767, 1024]]) {
    at(width, height, () => {
      const r = kids(CLOSE);
      assert.equal(widest(r), cardWidest(r), `at ${width}x${height}`);
      assert.equal(r.root.findAll(n => typeof n.type !== 'string' && n.props?.label === 'screen.result.finishButton').length, 1);
    });
  }
  at(768, 1024, () => assert.equal(widest(kids(CLOSE)), 360));
  const slots = corporate(CLOSE).root.findAll(n => flat(n).maxWidth === 360);
  assert.ok(slots.length > 0, 'corporate keeps the 360 cap');
});

check('the kids scenery is there, drawn before the words', () => {
  const r = kids(CLOSE);
  assert.equal(byId(r, 'scenery').length, 1);
  const all = r.root.findAll(() => true);
  assert.ok(all.indexOf(byId(r, 'scenery')[0]) < all.indexOf(hostWithText(r, 'corporate.result.closeTitle')));
});

check('the hint shows for close and far, not for passed, in kids', () => {
  const hints = (r: ReactTestRenderer) => textsOf(r).filter(x => /^corporate\.result\.\w+Hint$/.test(x));
  assert.deepEqual(hints(kids(PASSED)), []);
  assert.deepEqual(hints(kids(CLOSE)), ['corporate.result.closeHint']);
  assert.deepEqual(hints(kids(FAR)), ['corporate.result.farHint']);
});

check('the headline, score line and grade line are inside the card', () => {
  for (const [width, height] of [[390, 800], [844, 390]]) {
    at(width, height, () => {
      const card = kids(CLOSE).root.findAll(n => typeof n.type === 'string' && n.props['data-testid'] === 'result-card')[0];
      const inside = card.findAll(n => typeof n.type === 'string' && n.children.length === 1).map(n => n.children[0]);
      for (const words of ['corporate.result.closeTitle', 'corporate.result.score{"score":2,"max":3}', 'Grade One · Level A · Counting']) {
        assert.ok(inside.includes(words), `${words} at ${width}x${height}`);
      }
    });
  }
});

check('the grade line is centred under a stacked kids result only', () => {
  const line = 'Grade One · Level A · Counting';
  const centred = (r: ReactTestRenderer) =>
    r.root.findAll(n => typeof n.type !== 'string' && n.props?.children === line && flat(n).textAlign === 'center').length > 0;
  assert.ok(centred(kids(CLOSE)));
  assert.ok(!at(844, 390, () => centred(kids(CLOSE))));
  assert.ok(!centred(corporate(CLOSE)));
});

check('in a module quiz the lesson selected earlier does not decide the grade line\'s font', () => {
  const names = (moduleLanguage: 'km' | 'en', lessonLanguage: 'km' | 'en') => ({
    course: { gradename: 'Grade One', textLanguage: { gradename: 'en' } },
    unit: {
      levelname: moduleLanguage === 'km' ? 'កម្រិត ក' : 'Level A',
      textLanguage: { levelname: moduleLanguage },
    },
    lesson: {
      lessonid: 'ls-old',
      lessonname: lessonLanguage === 'km' ? 'រាប់ដល់ដប់' : 'Counting',
      textLanguage: { lessonname: lessonLanguage },
    },
  });
  const setAsKhmer = (selection: object) => {
    data.selection = selection;
    data.result = CLOSE;
    state.isCorporate = false;
    world.params = { kind: 'level', levelid: 'L1' };
    return render(h(Screen)).root.findAll(n => n.props?.textLanguage === 'km').length > 0;
  };
  assert.ok(!setAsKhmer(names('en', 'km')), 'Khmer lesson, English module');
  assert.ok(setAsKhmer(names('km', 'en')), 'English lesson, Khmer module');
  data.selection = LESSON_SELECTION;
});

check('the ring on a pass is filled with the fifth card colour in kids and the second in corporate', () => {
  const fill = (r: ReactTestRenderer) => r.root.findAll(n => n.type === 'circle')[0].props.fill;
  const cards = (THEME as any).colors.cards;
  assert.notEqual(cards[4].primary, cards[1].primary);
  assert.equal(fill(kids(PASSED)), cards[4].primary);
  assert.equal(fill(corporate(PASSED)), cards[1].primary);
});

// The sizes that reach each layout: stacked, stacked and low, narrow split
// screen, small phone sideways, wide sideways, tablet.
const SIZES = [[390, 800], [360, 740], [360, 499], [667, 375], [844, 390], [768, 1024], [640, 540], [960, 540], [1280, 900]] as const;
const hostById = (r: ReactTestRenderer, id: string) =>
  r.root.findAll(n => typeof n.type === 'string' && (n.props['data-testid'] ?? n.props.testID) === id)[0];
const ancestors = (node: any) => {
  const chain: any[] = [];
  for (let n = node.parent; n; n = n.parent) chain.push(n);
  return chain;
};
const holds = (node: any, id: string) =>
  node.findAll((n: any) => typeof n.type === 'string' && (n.props['data-testid'] ?? n.props.testID) === id).length > 0;

check('there is exactly one Finish button in both designs at every layout', () => {
  for (const [width, height] of SIZES) {
    at(width, height, () => {
      for (const [design, show] of [['kids', kids], ['corporate', corporate]] as const) {
        const found = show(CLOSE).root.findAll(
          n => n.type === 'button' && n.findAll(c => c.children?.includes('screen.result.finishButton')).length > 0,
        ).length;
        assert.equal(found, 1, `${design} at ${width}x${height}: ${found} Finish buttons`);
      }
    });
  }
});

check('on a small phone sideways Finish is under the card; when wider it is under the whole row', () => {
  const shared = (r: ReactTestRenderer) => {
    const card = hostById(r, 'result-card');
    const slot = hostById(r, 'finish-slot');
    const above = ancestors(slot);
    const all = r.root.findAll(() => true);
    assert.ok(all.indexOf(card) < all.indexOf(slot), 'the card comes first');
    return ancestors(card).find(n => above.includes(n));
  };
  at(667, 375, () => {
    const column = shared(kids(CLOSE));
    assert.ok(!holds(column, 'result-picture'), 'the picture is beside the card and Finish, not above Finish');
    assert.notEqual(flat(column).flexDirection, 'row', 'Finish is below the card, not beside it');
  });
  for (const [width, height] of [[844, 390], [960, 540]]) {
    at(width, height, () => {
      const around = shared(kids(CLOSE));
      assert.ok(holds(around, 'result-picture'), `under the whole row at ${width}x${height}`);
      assert.notEqual(flat(around).flexDirection, 'row', `Finish is not in the row at ${width}x${height}`);
    });
  }
});

check('nothing over the kids scenery is opaque except the card', () => {
  for (const [width, height] of SIZES) {
    at(width, height, () => {
      const r = kids(CLOSE);
      for (const id of ['result-card', 'finish-slot']) {
        for (const node of ancestors(hostById(r, id))) {
          if (holds(node, 'scenery')) break;
          if (node.props?.testID === 'result-card') continue; // the card is meant to be white
          const colour = flat(node).backgroundColor;
          assert.ok(
            colour === undefined || colour === 'transparent' || /^rgba\(.*,\s*0(\.0+)?\)$/.test(colour),
            `${colour} over the scenery at ${width}x${height}`,
          );
        }
      }
    });
  }
});

// Low tablets lying down, up to the height at which the stacked page fits.
const LOW_TABLETS = [
  [960, 516], [960, 540], [1024, 576], [1024, 600], [1180, 700],
  [1280, 696], [1280, 720], [1280, 752], [1280, 800], [1280, 849], [768, 600],
] as const;
// Portrait at any height, a wide window with height to spare, and one too narrow.
const STACKED = [[390, 844], [600, 700], [768, 1024], [800, 800], [800, 849], [1280, 850], [1280, 900], [767, 720], [767, 800], [683, 683], [479, 470]] as const;
// Wider than high, too low to stack and too narrow for the large sizes.
const LOW_AND_NARROW = [[480, 470], [520, 505], [640, 540], [683, 600], [683, 630], [720, 552], [767, 600], [767, 719]] as const;
const sizesShown = (r: ReactTestRenderer) => ({
  picture: flat(picture(r)).height,
  ring: r.root.findAll(n => n.type === 'svg')[0].props.width,
});

check('a low tablet puts the kids picture beside the card at the large sizes', () => {
  for (const [width, height] of LOW_TABLETS) {
    at(width, height, () => {
      const r = kids(FAR);
      assert.ok(sideBySide(r, 'result-picture'), `beside at ${width}x${height}`);
      assert.deepEqual(sizesShown(r), { picture: 160, ring: 148 }, `sizes at ${width}x${height}`);
      assert.ok(!holds(hostById(r, 'result-card'), 'result-picture'), 'the picture is outside the card');
    });
  }
  at(844, 390, () => assert.deepEqual(sizesShown(kids(FAR)), { picture: 112, ring: 112 }));
});

check('a portrait window, a high one and a narrow one keep the kids page stacked', () => {
  for (const [width, height] of STACKED) {
    at(width, height, () => assert.ok(!sideBySide(kids(FAR), 'result-picture'), `stacked at ${width}x${height}`));
  }
});

check('a low, narrow window puts the kids picture beside the card at the small sizes', () => {
  for (const [width, height] of LOW_AND_NARROW) {
    at(width, height, () => {
      const r = kids(FAR);
      assert.ok(sideBySide(r, 'result-picture'), `beside at ${width}x${height}`);
      assert.deepEqual(sizesShown(r), { picture: 112, ring: 112 }, `sizes at ${width}x${height}`);
    });
  }
});

check('corporate stays stacked in a low, narrow window of 500 or more', () => {
  for (const [width, height] of [[640, 540], [683, 600], [767, 600]]) {
    at(width, height, () => assert.ok(!sideBySide(corporate(FAR), 'corporate-mascot'), `stacked at ${width}x${height}`));
  }
});

check('corporate stays stacked on a low tablet', () => {
  for (const [width, height] of LOW_TABLETS) {
    at(width, height, () => assert.ok(!sideBySide(corporate(FAR), 'corporate-mascot'), `stacked at ${width}x${height}`));
  }
});

check('corporate draws no card and no kids picture', () => {
  state.isCorporate = true;
  world.params = {};
  const r = render(h(Screen));
  assert.equal(r.root.findAll(n => n.props?.testID === 'result-picture' || n.props?.testID === 'result-card').length, 0);
});

done();
