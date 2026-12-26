/**
 * The shared parts of the teacher's pages over react-native-web: what a screen
 * reader is told, what closes a dialog, when cards stack, and the states of a
 * page, in both designs.
 */
import {
  act,
  assert,
  check,
  done,
  extra,
  h,
  real,
  RN,
  services,
  state,
  THEME,
  type ReactTestInstance,
  type ReactTestRenderer,
} from '../../../components/ui/__tests__/a11yHarness';
import React from 'react';
import TestRenderer from 'react-test-renderer';
import kidsTokens from '../../../themes/tokens/kids';
import corporateTokens from '../../../themes/tokens/corporate';

let wide = false;
let permanentNav = false;
services.useNavShell = () => ({ usesTabletType: wide, hasPermanentNav: permanentNav });
services.useFont = (w?: string, r?: string, l?: string) => `font-${w}-${r}-${l ?? ''}`;
services.useTypeRole = () => ({ fontFamily: 'type', fontSize: 16, lineHeight: 24 });
extra['@/components/ui'] = { ...(extra['@/components/ui'] as object), AppButton: real('../AppButton') };
delete extra['@/screens/MyProgress/awards/awardsLogic'];
extra['@expo/vector-icons'] = { __esModule: true, MaterialIcons: (p: any) => h('icon', p) };

const P = require('../parts');
const usePageText = require('../../../components/ui/usePageText').default;
const useBarHeight = require('../../../components/ui/useBarHeight').default;
const PageCard = require('../../../components/ui/PageCard').default;
const { AVATAR_TINTS } = require('../logic/people');
const useWithModule = require('../useWithModule').default;

function design(name: 'kids' | 'corporate') {
  Object.assign(THEME, name === 'kids' ? kidsTokens : corporateTokens);
  state.isCorporate = name === 'corporate';
}

const focused: any[] = [];
function render(element: React.ReactElement): ReactTestRenderer {
  let r!: ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(element, {
      createNodeMock: el => ({
        focus: () => focused.push(el.props),
        // What react-native-web does with a node it has been given.
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        contains: () => false,
      }),
    });
  });
  return r;
}

const hosts = (r: ReactTestRenderer, test: (p: any) => boolean) =>
  r.root.findAll(n => typeof n.type === 'string' && test(n.props));
const byRole = (r: ReactTestRenderer, role: string) => hosts(r, p => p.role === role);
/** The component that takes a press and carries this testID. */
const pressable = (r: ReactTestRenderer, testID: string) =>
  r.root.findAll(n => n.props.testID === testID && typeof n.props.onPress === 'function')[0];
const press = (r: ReactTestRenderer, testID: string) => {
  const node = pressable(r, testID);
  assert.ok(node, `nothing to press at ${testID}`);
  act(() => node.props.onPress({}));
};
const textsOf = (node: ReactTestInstance): string[] => {
  const out: string[] = [];
  const walk = (n: ReactTestInstance): void =>
    n.children.forEach(c => (typeof c === 'string' ? out.push(c) : walk(c)));
  walk(node);
  return out;
};
const all = (r: ReactTestRenderer) => textsOf(r.root);
const shows = (r: ReactTestRenderer, text: string) => all(r).includes(text);
/** The flattened style of a host node, as react-native-web hands it to the DOM. */
const styleOf = (n: ReactTestInstance) => RN.StyleSheet.flatten(n.props.style) ?? {};
/** The props a react-native component was given (not only what reaches the DOM). */
const given = (r: ReactTestRenderer, test: (p: any) => boolean) => r.root.findAll(n => test(n.props))[0].props;

const CLASSES = [
  { standardid: 's1', standardname: 'Class 1A', learners: 3 },
  { standardid: 's2', standardname: 'ថ្នាក់ទី ២ក', learners: 1 },
];

function ClassHarness({ classes = CLASSES, variant = 'field', log }: any) {
  const [id, setId] = React.useState('s1');
  return h(P.ClassChoice, {
    classes,
    current: classes.find((c: any) => c.standardid === id),
    variant,
    aside: variant === 'compact' ? h(RN.Text, null, 'aside words') : undefined,
    onChoose: (next: string) => {
      log?.push(next);
      setId(next);
    },
  });
}

const dialogOpen = (r: ReactTestRenderer) => r.root.findByType('modal' as any).props.visible === true;

for (const look of ['kids', 'corporate'] as const) {
  design(look);
  const word = look === 'corporate' ? 'teacher.pick.cohort' : 'teacher.pick.class';

  check(`${look}: the class field says what it is and which, and whether its list is open`, () => {
    const r = render(h(ClassHarness));
    const field = () => hosts(r, p => p['data-testid'] === 'class-choice')[0];
    assert.equal(field().props['aria-label'], `${word}, Class 1A`);
    assert.equal(field().props['aria-expanded'], false);
    assert.equal(dialogOpen(r), false);
    press(r, 'class-choice');
    assert.equal(field().props['aria-expanded'], true);
    assert.equal(dialogOpen(r), true);
    assert.ok(shows(r, look === 'corporate' ? 'teacher.pick.chooseCohort' : 'teacher.pick.chooseClass'));
  });

  check(`${look}: the list is radio buttons with the chosen one checked and focused`, () => {
    const r = render(h(ClassHarness));
    press(r, 'class-choice');
    const radios = byRole(r, 'radio');
    assert.deepEqual(radios.map(n => n.props['aria-checked']), [true, false]);
    assert.equal(radios[1].props['aria-label'], 'ថ្នាក់ទី ២ក, teacher.countLearners{"count":1}');
    assert.equal(byRole(r, 'radiogroup').length, 1);
    focused.length = 0;
    act(() => r.root.findByType('modal' as any).props.onShow());
    assert.equal(focused.length, 1);
    assert.equal(focused[0]['aria-checked'], true);
    assert.equal(focused[0].role, 'radio');
  });

  check(`${look}: a choice closes the list and is shown`, () => {
    const log: string[] = [];
    const r = render(h(ClassHarness, { log }));
    press(r, 'class-choice');
    press(r, 'class-choice-dialog-option-s2');
    assert.deepEqual(log, ['s2']);
    assert.equal(dialogOpen(r), false);
    assert.ok(shows(r, 'ថ្នាក់ទី ២ក'));
  });

  check(`${look}: Cancel, a tap beside it, and Back or Escape close without choosing`, () => {
    const log: string[] = [];
    const r = render(h(ClassHarness, { log }));
    for (const close of [
      () => press(r, 'class-choice-dialog-cancel'),
      () => act(() => given(r, p => p.testID === 'class-choice-dialog-scrim').onResponderRelease()),
      () => act(() => r.root.findByType('modal' as any).props.onRequestClose()),
    ]) {
      press(r, 'class-choice');
      assert.equal(dialogOpen(r), true);
      close();
      assert.equal(dialogOpen(r), false);
    }
    assert.deepEqual(log, []);
  });

  check(`${look}: the background beside the list takes a tap and can never have the focus`, () => {
    const r = render(h(ClassHarness));
    press(r, 'class-choice');
    const beside = given(r, p => p.testID === 'class-choice-dialog-scrim');
    assert.equal(beside.onStartShouldSetResponder(), true);
    // Nothing that a browser would focus: a control, or anything with a tab stop.
    for (const prop of ['onPress', 'tabIndex', 'focusable', 'accessibilityRole', 'role']) {
      assert.equal(beside[prop], undefined, prop);
    }
  });

  check(`${look}: Space chooses a chip and a row of the list on the web when it comes up, without scrolling`, () => {
    const log: string[] = [];
    const send = (testID: string, handler: 'onKeyDown' | 'onKeyUp', key = ' ') => {
      let prevented = false;
      const on = given(r, p => p.testID === testID && !!p.onKeyDown)[handler];
      act(() => on({ key, preventDefault: () => (prevented = true) }));
      return prevented;
    };
    state.os = 'web';
    let r = render(
      h(P.ChoiceChips, {
        label: 'Sort by',
        options: [{ id: 'name', label: 'Name' }, { id: 'look', label: 'Needs a look' }],
        value: 'name',
        onChange: (id: string) => log.push(id),
        testID: 'sort',
      }),
    );
    // Held down: the key repeats, and nothing is chosen yet.
    for (let i = 0; i < 3; i += 1) {
      assert.equal(send('sort-look', 'onKeyDown'), true, 'the page stays where it is');
    }
    assert.deepEqual(log, []);
    send('sort-look', 'onKeyUp');
    assert.deepEqual(log, ['look']);
    assert.equal(send('sort-look', 'onKeyDown', 'Tab'), false, 'other keys are left alone');
    send('sort-look', 'onKeyUp', 'Tab');
    assert.deepEqual(log, ['look']);

    const chosen: string[] = [];
    r = render(h(ClassHarness, { log: chosen }));
    press(r, 'class-choice');
    send('class-choice-dialog-option-s2', 'onKeyDown');
    assert.deepEqual(chosen, [], 'the list stays open while the key is down');
    assert.equal(dialogOpen(r), true);
    send('class-choice-dialog-option-s2', 'onKeyUp');
    assert.deepEqual(chosen, ['s2']);
    assert.equal(dialogOpen(r), false);

    state.os = 'android';
    r = render(h(ClassHarness));
    press(r, 'class-choice');
    // The row as it was written: nothing given for a key.
    const row = given(r, p => p.testID === 'class-choice-dialog-option-s2' && p.accessibilityRole === 'radio');
    assert.equal(row.onKeyDown, undefined);
    assert.equal(row.onKeyUp, undefined);
    state.os = 'web';
  });

  check(`${look}: one class is plain text, not a button; no class, nothing`, () => {
    for (const variant of ['field', 'compact']) {
      const r = render(h(ClassHarness, { classes: [CLASSES[0]], variant }));
      assert.ok(shows(r, 'Class 1A'));
      assert.equal(byRole(r, 'button').length, 0);
      assert.equal(hosts(r, p => p.name === 'keyboard-arrow-down').length, 0);
      assert.equal(r.root.findAllByType('modal' as any).length, 0);
    }
    const none = render(h(P.ClassChoice, { classes: [], variant: 'field', onChoose: () => 0 }));
    assert.equal(none.toJSON(), null);
  });

  check(`${look}: the compact line has the name, the arrow and what the page says`, () => {
    const r = render(h(ClassHarness, { variant: 'compact' }));
    assert.ok(shows(r, 'aside words'));
    assert.equal(hosts(r, p => p.name === 'keyboard-arrow-down').length, 1);
    assert.equal(byRole(r, 'button').length, 1);
  });

  check(`${look}: chips are radio buttons in a named group, one chosen, with a thicker edge`, () => {
    const log: string[] = [];
    const r = render(
      h(P.ChoiceChips, {
        label: 'Sort by',
        options: [{ id: 'name', label: 'Name' }, { id: 'look', label: 'Needs a look' }],
        value: 'name',
        onChange: (id: string) => log.push(id),
        testID: 'sort',
      }),
    );
    assert.equal(byRole(r, 'radiogroup')[0].props['aria-label'], 'Sort by');
    const radios = byRole(r, 'radio');
    assert.deepEqual(radios.map(n => n.props['aria-checked']), [true, false]);
    // The chip is drawn inside the control.
    const [on, off] = radios.map(
      n => n.findAll(c => typeof c.type === 'string' && !!styleOf(c).borderTopWidth)[0],
    );
    assert.equal(styleOf(on).borderTopWidth, '2px');
    assert.equal(styleOf(off).borderTopWidth, '1.5px');
    assert.notEqual(styleOf(on).backgroundColor, styleOf(off).backgroundColor);
    press(r, 'sort-look');
    assert.deepEqual(log, ['look']);
  });

  check(`${look}: a chip is 36 high on screen in a target of 48, and takes no more room`, () => {
    state.os = 'web';
    const r = render(
      h(P.ChoiceChips, { label: 'l', options: [{ id: 'a', label: 'A' }], value: 'a', onChange: () => 0 }),
    );
    const target = styleOf(byRole(r, 'radio')[0]);
    const chip = styleOf(byRole(r, 'radio')[0].findAll(c => typeof c.type === 'string' && !!styleOf(c).borderTopWidth)[0]);
    const row = styleOf(byRole(r, 'radiogroup')[0]);
    assert.equal(target.minHeight, '48px');
    assert.equal(chip.minHeight, '36px');
    // 6 above and below, given back by the row: rows of chips are 12 apart.
    assert.equal(target.paddingTop, '6px');
    assert.equal(target.paddingBottom, '6px');
    assert.equal(row.marginTop, '-6px');
    assert.equal(row.marginBottom, '-6px');
    assert.equal(row.rowGap, '0px');
    // 4 to each side, given back by the chip itself.
    assert.equal(target.paddingLeft, '4px');
    assert.equal(target.marginLeft, '-4px');
    assert.equal(target.paddingRight, '4px');
    assert.equal(target.marginRight, '-4px');
  });

  check(`${look}: the avatar is hidden decoration on the learner's own tint`, () => {
    const learner = { studentid: 'st-7', firstname: 'Testa', username: 'testa.k' };
    const r = render(h(P.LearnerAvatar, { learner }));
    const box = hosts(r, p => p['aria-hidden'] === true)[0];
    assert.deepEqual(textsOf(box), ['TE']);
    const style = styleOf(box);
    assert.equal(style.minWidth, '42px');
    assert.equal(style.minHeight, '42px');
    assert.equal(style.height, undefined);
    assert.equal(style.borderTopLeftRadius, look === 'corporate' ? '999px' : '8px');
    const tint = require('../logic/people').avatarTint('st-7');
    assert.ok(AVATAR_TINTS.includes(tint));
    const rgb = tint.slice(1).match(/../g)!.map((x: string) => parseInt(x, 16));
    assert.equal(style.backgroundColor, `rgba(${rgb.join(',')},1.00)`);
  });

  check(`${look}: a result is an icon and a word`, () => {
    const colours = new Set<string>();
    for (const [result, icon, key] of [
      ['passed', 'check', 'teacher.passed'],
      ['notYet', 'refresh', 'teacher.notYet'],
      ['notTried', 'radio-button-unchecked', 'teacher.notTried'],
    ]) {
      const r = render(h(P.ResultTag, { state: result }));
      const drawn = hosts(r, p => p.name === icon)[0];
      assert.ok(drawn, icon);
      assert.equal(drawn.props['aria-hidden'], true);
      assert.ok(shows(r, key));
      colours.add(drawn.props.color);
    }
    assert.equal(colours.size, 3);
  });

  check(`${look}: a row that leads somewhere is a button with one sentence and an arrow`, () => {
    let pressed = 0;
    state.os = 'web';
    const r = render(
      h(
        P.ListRow,
        { spoken: 'Testa, Has not started', onPress: () => (pressed += 1), testID: 'row' },
        h(RN.Text, null, 'Testa'),
      ),
    );
    const button = byRole(r, 'button').length ? byRole(r, 'button')[0] : hosts(r, p => p['data-testid'] === 'row')[0];
    assert.equal(button.props['aria-label'], 'Testa, Has not started');
    assert.equal(hosts(r, p => p.name === 'chevron-right').length, 1);
    press(r, 'row');
    assert.equal(pressed, 1);
  });

  check(`${look}: a row that leads nowhere is one sentence, without button or arrow`, () => {
    const row = () =>
      h(P.ListRow, { spoken: 'Question 4, 6 of 17 right', testID: 'row' }, h(RN.Text, null, 'Question 4'));
    state.os = 'web';
    const web = render(row());
    assert.equal(byRole(web, 'button').length, 0);
    assert.equal(hosts(web, p => p.name === 'chevron-right').length, 0);
    const hidden = hosts(web, p => p['aria-hidden'] === true)[0];
    assert.ok(textsOf(hidden).includes('Question 4'), 'the shown texts are hidden on web');
    assert.ok(shows(web, 'Question 4, 6 of 17 right'), 'and the sentence is there to be read');
    assert.ok(!textsOf(hidden).includes('Question 4, 6 of 17 right'));
    state.os = 'android';
    const phone = render(row());
    const group = given(phone, p => p.accessibilityLabel === 'Question 4, 6 of 17 right');
    assert.equal(group.accessible, true);
    assert.ok(!shows(phone, 'Question 4, 6 of 17 right'), 'no second copy on a phone');
    state.os = 'web';
  });

  check(`${look}: a card of rows has its corners at the ends and leaves out what is false`, () => {
    const r = render(
      h(
        P.ListCard,
        null,
        h(RN.Text, { key: 'a' }, 'a'),
        false,
        h(RN.Text, { key: 'b' }, 'b'),
        // What `{count && …}` leaves behind when there is nothing to show.
        0,
        '',
        h(RN.Text, { key: 'c' }, 'c'),
      ),
    );
    const frames = hosts(r, p => !!p.style && RN.StyleSheet.flatten(p.style)?.borderLeftWidth === '1px');
    assert.equal(frames.length, 3);
    const radius = look === 'corporate' ? '16px' : '8px';
    assert.deepEqual(frames.map(f => styleOf(f).borderTopLeftRadius), [radius, '0px', '0px']);
    assert.deepEqual(frames.map(f => styleOf(f).borderBottomLeftRadius), ['0px', '0px', radius]);
    assert.deepEqual(frames.map(f => styleOf(f).borderBottomWidth), ['0px', '0px', '1px']);
  });

  check(`${look}: a page heading is a header, with its link as a button`, () => {
    let pressed = 0;
    const r = render(
      h(P.PageHeading, {
        title: 'Needs a look',
        link: { label: 'See all 8', onPress: () => (pressed += 1) },
      }),
    );
    assert.deepEqual(textsOf(byRole(r, 'heading')[0]), ['Needs a look']);
    const link = byRole(r, 'button')[0];
    assert.equal(link.props['aria-label'], 'See all 8');
    assert.equal(styleOf(link).minHeight, '48px');
    act(() => given(r, p => p.onPress && p.accessibilityLabel === 'See all 8').onPress());
    assert.equal(pressed, 1);
  });

  check(`${look}: a stat card is one sentence; three stack below 96 each or with large text`, () => {
    const row = () =>
      h(
        P.StatRow,
        { testID: 'stats' },
        h(P.StatCard, { value: '24', label: 'learners' }),
        h(P.StatCard, { value: '18', label: 'active', spoken: '18 active this week' }),
        h(P.StatCard, { value: '42%', label: 'done' }),
      );
    const direction = (width: number, fontScale = 1) => {
      state.window = { width, height: 800, fontScale };
      const r = render(row());
      act(() =>
        given(r, p => p.testID === 'stats' && p.onLayout).onLayout({
          // What a page leaves of the window: 18 on each side.
          nativeEvent: { layout: { width: width - 36 } },
        }),
      );
      assert.ok(shows(r, '24 learners') && shows(r, '18 active this week'));
      return styleOf(hosts(r, p => p['data-testid'] === 'stats')[0]).flexDirection;
    };
    assert.equal(direction(360), 'row');
    assert.equal(direction(320), 'column');
    assert.equal(direction(360, 1.3), 'column');
    state.window = undefined;
  });

  check(`${look}: a kids module list says curriculum and grade only when there are two`, () => {
    const module = (levelid: string, levelname: string, gradeid: string) => ({
      levelid,
      levelname,
      levelorder: 1,
      contentlanguage: 'en',
      translations: { km: { levelname: 'បូក' } },
      grade: { gradeid, gradename: `Grade ${gradeid}` },
      curriculum: { curriculumid: 'c', curriculumname: 'Numbers' },
    });
    const two = [module('a', 'Adding', '1'), module('b', 'Taking away', '2')];
    const open = (modules: any[], language = 'en') => {
      state.language = language;
      const r = render(h(P.ModuleChoice, { modules, current: modules[0], onChoose: () => 0 }));
      press(r, 'module-choice');
      return r;
    };
    assert.ok(shows(open(two), 'Numbers · Grade 1'));
    assert.ok(!shows(open([two[0], module('c', 'More', '1')]), 'Numbers · Grade 1'));
    const khmer = open(two, 'km');
    assert.ok(shows(khmer, 'បូក'), 'the translated name in a Khmer interface');
    assert.ok(!shows(khmer, 'Adding'));
    assert.equal(
      hosts(khmer, p => p['data-testid'] === 'module-choice')[0].props['aria-label'],
      'teacher.pick.module, បូក',
    );
    state.language = 'en';
  });
}

check('the module as a heading: a heading with a button of 48, an arrow, Khmer type for a Khmer name', () => {
  design('kids');
  state.language = 'en';
  const module = (levelid: string, levelname: string) => ({
    levelid,
    levelname,
    levelorder: 1,
    contentlanguage: 'en',
    grade: { gradeid: '1', gradename: 'Grade 1' },
    curriculum: { curriculumid: 'c', curriculumname: 'Numbers' },
  });
  const modules = [module('a', 'បូក'), module('b', 'Taking away')];
  const r = render(
    h(P.ModuleChoice, { variant: 'heading', modules, current: modules[0], onChoose: () => 0 }),
  );
  const button = () => hosts(r, p => p['data-testid'] === 'module-choice')[0];
  const heading = byRole(r, 'heading')[0];
  assert.ok(heading.findAll(n => n === button()).length, 'the button is in the heading');
  assert.equal(button().props['aria-expanded'], false);
  assert.equal(styleOf(button()).minHeight, '48px');
  assert.equal(button().findAll(n => n.props.name === 'keyboard-arrow-down').length > 0, true);
  const name = button().findAll(n => typeof n.type === 'string' && n.children[0] === 'បូក')[0];
  assert.equal(styleOf(name).fontFamily, 'font-bold-display-km');
  press(r, 'module-choice');
  assert.equal(button().props['aria-expanded'], true);
});

// ---- the page ------------------------------------------------------------------

const answer = (extraAnswer: object = {}) => ({
  now: new Date('2026-12-26T12:00:00Z'),
  loading: false,
  refreshing: false,
  stale: false,
  unavailable: null,
  gone: false,
  refresh: async () => {
    refreshes += 1;
  },
  ...extraAnswer,
});
let refreshes = 0;
const data = { asof: '2026-12-26T12:00:00Z' };
const page = (a: object, props: object = {}) =>
  render(
    h(P.TeacherPage, {
      title: 'My class',
      answer: answer(a),
      skeleton: h(RN.Text, null, 'blocks'),
      above: h(RN.Text, null, 'above it all'),
      children: () => h(RN.Text, null, 'the page'),
      ...props,
    }),
  );
const button = (r: ReactTestRenderer, testID: string) => hosts(r, p => p['data-testid'] === testID);

for (const look of ['kids', 'corporate'] as const) {
  design(look);

  check(`${look}: loading shows the blocks and says Loading once`, () => {
    state.os = 'web';
    const r = page({ loading: true });
    assert.ok(shows(r, 'teacher.loading'));
    assert.equal(all(r).filter(t => t === 'teacher.loading').length, 1);
    assert.ok(textsOf(hosts(r, p => p['aria-hidden'] === true)[0]).includes('blocks'));
    assert.ok(shows(r, 'above it all'));
    assert.ok(!shows(r, 'the page'));
    assert.equal(button(r, 'teacher-refresh').length, 0);
  });

  check(`${look}: an answer shows the page, its age and a refresh button`, () => {
    const r = page({ data });
    assert.ok(shows(r, 'the page') && shows(r, 'above it all'));
    assert.ok(all(r).some(t => t.startsWith('teacher.asOfToday')));
    const refresh = button(r, 'teacher-refresh')[0];
    assert.equal(refresh.props['aria-label'], 'teacher.refresh');
    refreshes = 0;
    press(r, 'teacher-refresh');
    assert.equal(refreshes, 1);
    assert.equal(button(r, 'teacher-saved-note').length, 0);
  });

  check(`${look}: a stale answer stays, with when it was saved and Retry`, () => {
    // The note says when the answer was made, not when this device got it.
    const old = { ...data, asof: '2026-12-20T09:00:00.000Z' };
    const r = page({ data: old, stale: true });
    assert.ok(shows(r, 'the page'));
    // The page's "now" is 26 December 2026: the year goes without saying. The
    // day is the one on the device's own calendar.
    const saidDate = new RegExp(`"date":"${new Date(old.asof).getDate()} [^0-9]+, `);
    assert.ok(all(r).some(t => t.startsWith('teacher.saved{') && saidDate.test(t)));
    refreshes = 0;
    press(r, 'teacher-saved-retry');
    assert.equal(refreshes, 1);
    // On the note's grey the kids link takes the darker of the two blues.
    const link = byRole(r, 'button').filter(n => n.props['data-testid'] === 'teacher-saved-retry')[0];
    const words = link.findAll(c => typeof c.type === 'string' && !!styleOf(c).color)[0];
    const wanted = look === 'corporate' ? THEME.colors.primary : THEME.colors.selectionText;
    const rgb = wanted.slice(1).match(/../g)!.map((x: string) => parseInt(x, 16));
    assert.equal(styleOf(words).color, `rgba(${rgb.join(',')},1.00)`);
    assert.notEqual(THEME.colors.primary, look === 'corporate' ? '' : THEME.colors.selectionText);
  });

  check(`${look}: My class notes either kept answer, with the older time; Scores only its module's`, () => {
    const made = (day: number, stale: boolean) =>
      answer({ data: { asof: `2026-12-${day}T09:00:00.000Z` }, stale });
    // The day the note names, or ''. My class stands on the overview and draws
    // the module's table too; Scores stands on the module.
    const note = (screen: 'My class' | 'Scores', overview: object, module: object) => {
      const Both = () =>
        h(P.SavedNote, {
          answer: useWithModule(screen === 'Scores' ? module : overview, overview, module),
        });
      const said = all(render(h(Both))).find(t => t.startsWith('teacher.saved{')) ?? '';
      return /"date":"(\d+) /.exec(said)?.[1] ?? '';
    };
    const cases: Array<[string, ReturnType<typeof answer>, ReturnType<typeof answer>, string, string]> = [
      ['neither kept', made(24, false), made(22, false), '', ''],
      ['the module kept', made(24, false), made(22, true), '22', '22'],
      ['the overview kept', made(21, true), made(22, false), '21', ''],
      ['both, the module older', made(23, true), made(19, true), '19', '19'],
      ['both, the overview older', made(18, true), made(20, true), '18', '20'],
    ];
    // The note names the day on the device's own calendar.
    const local = (day: string) => day && String(new Date(`2026-12-${day}T09:00:00.000Z`).getDate());
    for (const [what, overview, module, myClass, scores] of cases) {
      assert.equal(note('My class', overview, module), local(myClass), `My class, ${what}`);
      assert.equal(note('Scores', overview, module), local(scores), `Scores, ${what}`);
    }
  });

  check(`${look}: cannot be shown: Retry, and Back on a detail page; what is above stays`, () => {
    refreshes = 0;
    let backs = 0;
    const top = page({ unavailable: 'needsConnection' });
    assert.ok(shows(top, 'screen.offline.needsConnection'));
    assert.ok(shows(top, 'above it all'));
    press(top, 'teacher-unavailable-retry');
    assert.equal(refreshes, 1);
    assert.equal(button(top, 'teacher-unavailable-back').length, 0);
    const detail = page({ unavailable: 'unavailable' }, { onBack: () => (backs += 1), hasHeader: true });
    assert.equal(button(detail, 'teacher-unavailable-retry').length, 1);
    press(detail, 'teacher-unavailable-back');
    assert.equal(backs, 1);
  });

  check(`${look}: gone: only Back where there is one, else Retry`, () => {
    const gone = { unavailable: 'unavailable', gone: true };
    const detail = page(gone, { onBack: () => 0 });
    assert.equal(button(detail, 'teacher-unavailable-retry').length, 0);
    assert.equal(button(detail, 'teacher-unavailable-back').length, 1);
    assert.equal(button(page(gone), 'teacher-unavailable-retry').length, 1);
  });

  check(`${look}: its own title only with a rail or sidebar, never on a detail page`, () => {
    permanentNav = false;
    assert.equal(byRole(page({ data }), 'heading').length, 0);
    permanentNav = true;
    const own = page({ data });
    assert.deepEqual(textsOf(byRole(own, 'heading')[0]), ['My class']);
    assert.equal(byRole(page({ data }, { hasHeader: true }), 'heading').length, 0);
    permanentNav = false;
  });

  check(`${look}: 18 around on a phone, 28 around at most 1120 on a wide window`, () => {
    const measure = () => {
      const r = page({ data });
      const scroll = given(r, p => !!p.contentContainerStyle).contentContainerStyle;
      const column = hosts(r, p => !!p.style && RN.StyleSheet.flatten(p.style)?.maxWidth === '1120px');
      return { padding: scroll.padding, column: column.length };
    };
    wide = false;
    assert.deepEqual(measure(), { padding: 18, column: 1 });
    wide = true;
    assert.deepEqual(measure(), { padding: 28, column: 1 });
    wide = false;
  });

  check(`${look}: pull to refresh asks`, () => {
    const r = page({ data });
    refreshes = 0;
    act(() => given(r, p => typeof p.onRefresh === 'function' && 'refreshing' in p).onRefresh());
    assert.equal(refreshes, 1);
  });
}

// ---- type and the shared pieces -------------------------------------------------

function TypeProbe({ textLanguage, size, out }: any) {
  const { text } = usePageText(textLanguage);
  Object.assign(out, text('body', 'normal', size, '#000', 18));
  return null;
}
const typed = (size: number, textLanguage?: string) => {
  const out: any = {};
  render(h(TypeProbe, { size, textLanguage, out }));
  return out;
};

check('corporate type: the size asked for in Latin; Khmer at least 13 with 1.6 lines', () => {
  design('corporate');
  state.language = 'en';
  assert.equal(typed(12.5).fontSize, 12.5);
  assert.equal(typed(12.5).lineHeight, 18);
  assert.equal(typed(12.5, 'km').fontSize, 13);
  assert.equal(typed(12.5, 'km').lineHeight, 21);
  assert.equal(typed(12.5, 'km').fontFamily, 'font-normal-body-km');
  state.language = 'km';
  assert.equal(typed(15).lineHeight, 24);
  assert.equal(typed(15, 'en').lineHeight, 18, 'a Latin name keeps Latin lines');
  assert.equal(typed(15).letterSpacing, 0);
  state.language = 'en';
});

check('kids type: nothing under its caption size; the small print of these pages is 14', () => {
  design('kids');
  assert.equal(typed(13).fontSize, 16, 'the stand-in caption');
  assert.equal(typed(14).fontSize, 14);
  const sizes: number[] = [];
  const Small = () => {
    sizes.push(P.useSmallSize());
    return null;
  };
  render(h(Small));
  design('corporate');
  render(h(Small));
  assert.deepEqual(sizes, [14, 12.5]);
});

for (const look of ['kids', 'corporate'] as const) {
  const size = look === 'kids' ? 14 : 12.5;
  const drawn = (props: Record<string, unknown>) => {
    design(look);
    state.language = 'en';
    const r = render(h(P.PersonName, { testID: 'person', style: { fontSize: 14, lineHeight: 20 }, ...props }));
    const texts = r.root
      .findAll(n => n.type === RN.Text)
      .map(n => ({
        text: textsOf(n).join(''),
        style: Object.assign({}, ...[n.props.style].flat(9).filter(Boolean)) as Record<string, any>,
        lines: n.props.numberOfLines as number | undefined,
      }));
    return { r, texts };
  };

  check(`${look}: a name alone is the name; a shared one has the username after it, small`, () => {
    assert.deepEqual(drawn({ name: 'Testa', username: null }).texts.map(t => t.text), ['Testa']);
    const { texts } = drawn({ name: 'Testa', username: 'testa.k' });
    assert.deepEqual(texts.map(t => t.text), ['Testa', 'testa.k']);
    assert.equal(parseFloat(texts[1].style.fontSize), size);
  });

  check(`${look}: neither the name nor the username is wider than its place`, () => {
    for (const numberOfLines of [undefined, 3]) {
      const { texts } = drawn({ name: 'Testa', username: 'testa.k', numberOfLines });
      for (const text of texts) {
        assert.deepEqual([text.style.flexShrink, text.style.maxWidth], [1, '100%'], `${text.text} at ${numberOfLines}`);
      }
      assert.equal(texts.length, 2);
    }
  });

  check(`${look}: without a line limit the username stands beside the name or below it`, () => {
    const { r, texts } = drawn({ name: 'Testa', username: 'testa.k' });
    const box = hosts(r, p => p['data-testid'] === 'person')[0].props.style;
    assert.equal(box.flexDirection, 'row');
    assert.equal(box.flexWrap, 'wrap');
    assert.ok(texts.every(t => t.lines === undefined));
  });

  check(`${look}: of two lines the username has the second; alone a name has both`, () => {
    const two = drawn({ name: 'Testa', username: 'testa.k', numberOfLines: 2 });
    assert.deepEqual(two.texts.map(t => t.lines), [1, 1]);
    assert.notEqual(hosts(two.r, p => p['data-testid'] === 'person')[0].props.style.flexDirection, 'row');
    assert.deepEqual(drawn({ name: 'Testa', username: null, numberOfLines: 2 }).texts.map(t => t.lines), [2]);
  });

  check(`${look}: a cut Khmer name keeps room for its lowest signs; a Latin one needs none`, () => {
    const khmer = drawn({ name: 'ក្រវាន់', username: null, numberOfLines: 2 }).texts[0].style;
    assert.ok(parseFloat(khmer.paddingBottom) > 0);
    const latin = drawn({ name: 'Testa', username: null, numberOfLines: 2 }).texts[0].style;
    assert.equal(latin.paddingBottom, undefined);
  });
}

check('what follows a row\'s text moves below it rather than squeeze it', () => {
  const basisOf = (fontScale: number) => {
    state.window = { width: 390, height: 800, fontScale };
    const r = render(
      h(P.ListRow, { spoken: 's', trailing: h(RN.Text, null, 'tag') }, h(RN.Text, null, 'words')),
    );
    const wrap = hosts(r, p => !!p.style && RN.StyleSheet.flatten(p.style)?.flexWrap === 'wrap');
    assert.equal(wrap.length, 1);
    const column = hosts(r, p => !!p.style && RN.StyleSheet.flatten(p.style)?.flexBasis !== undefined);
    return styleOf(column[0]).flexBasis;
  };
  assert.equal(basisOf(1), '90px');
  assert.equal(basisOf(2), '180px');
  state.window = undefined;
});

check('a chip is never wider than its row, so that a long label wraps', () => {
  design('kids');
  const r = render(
    h(P.ChoiceChips, {
      label: 'Sort by',
      options: [{ id: 'a', label: 'A quiz with a long name of its own, more than a row holds' }],
      value: 'a',
      onChange: () => undefined,
      testID: 'sort',
    }),
  );
  const chip = byRole(r, 'radio')[0];
  assert.equal(styleOf(chip).maxWidth, '100%');
});

check('kids tags and chips are 14, corporate 13', () => {
  const sizes = () => {
    const tag = render(h(P.ResultTag, { state: 'passed' }));
    const chips = render(
      h(P.ChoiceChips, { label: 'l', options: [{ id: 'a', label: 'A' }], value: 'a', onChange: () => 0 }),
    );
    return [
      styleOf(hosts(tag, p => !!p.style && !!RN.StyleSheet.flatten(p.style)?.fontSize)[0]).fontSize,
      styleOf(hosts(chips, p => !!p.style && !!RN.StyleSheet.flatten(p.style)?.fontSize)[0]).fontSize,
    ];
  };
  design('kids');
  assert.deepEqual(sizes(), ['14px', '14px']);
  design('corporate');
  assert.deepEqual(sizes(), ['13px', '13px']);
});

check('stat cards fill their cells, so that a row is of one height', () => {
  const r = render(h(P.StatRow, null, h(P.StatCard, { value: '1', label: 'a' })));
  const cards = hosts(r, p => !!p.style && RN.StyleSheet.flatten(p.style)?.borderTopWidth === '1px');
  assert.equal(styleOf(cards[0]).flexGrow, 1);
});

check('on a phone the screen reader\'s focus is moved once, to the node\'s tag', () => {
  const { moveFocusTo } = require('../parts/focus');
  const native = RN as any;
  const before = { os: state.os, handle: native.findNodeHandle, focus: native.AccessibilityInfo.setAccessibilityFocus };
  const node = { name: 'a row' };
  const asked: unknown[] = [];
  const moved: unknown[] = [];
  state.os = 'android';
  native.findNodeHandle = (of: unknown) => {
    asked.push(of);
    return 41;
  };
  native.AccessibilityInfo.setAccessibilityFocus = (tag: unknown) => moved.push(tag);
  try {
    moveFocusTo(null);
    assert.deepEqual([asked, moved], [[], []]);
    moveFocusTo(node);
    assert.deepEqual([asked, moved], [[node], [41]]);
  } finally {
    state.os = before.os;
    native.findNodeHandle = before.handle;
    native.AccessibilityInfo.setAccessibilityFocus = before.focus;
  }
});

check('a text of the quiz pages asks Khmer room for as many lines as it may have', () => {
  const Words = require('../scores/Words').default;
  const { khmerRoom } = require('../../../components/ui/khmerRoom');
  design('kids');
  state.language = 'en';
  const words = 'សំណួរទីមួយ';
  const r = render(h(Words, { size: 14, line: 20, numberOfLines: 2 }, words));
  const style = styleOf(r.root.findAll(n => typeof n.type === 'string' && n.children[0] === words)[0]);
  const room = khmerRoom(14, parseFloat(style.lineHeight), 2);
  assert.notDeepEqual(room, khmerRoom(14, parseFloat(style.lineHeight), 1), 'the two differ at this size');
  assert.equal(parseFloat(style.paddingBottom), room.paddingBottom);
});

check('while a number is not there, its words are not drawn, whatever the colours', () => {
  for (const look of ['kids', 'corporate'] as const) {
    design(look);
    const r = render(h(P.StatCard, { value: '24', label: 'learners', testID: 'stat', placeholder: true }));
    const words = r.root.findAll(n => n.type === RN.Text);
    assert.deepEqual(words.map(n => textsOf(n).join('')), ['24', 'learners']);
    for (const text of words) {
      const style = Object.assign({}, ...[text.props.style].flat(9).filter(Boolean));
      assert.equal(style.opacity, 0);
      assert.notEqual(style.color, 'transparent');
      assert.equal(style.backgroundColor, undefined, 'the block is not the text, or it would go too');
      // The block around the words, grey in its own right.
      let block = text.parent!;
      while (block.type !== RN.View) block = block.parent!;
      const around = Object.assign({}, ...[block.props.style].flat(9).filter(Boolean));
      assert.ok(around.backgroundColor, 'a grey block');
      assert.equal(around.alignSelf, 'flex-start');
      assert.equal(around.opacity, undefined);
    }
  }
});

check('a held Enter presses only what it was first pressed on, while a teacher\'s page is open', () => {
  const useHeldEnter = require('../parts/useHeldEnter').default;
  const listeners = new Set<(event: object) => void>();
  const held = (globalThis as any).document;
  (globalThis as any).document = {
    // Heard before the element's own listeners: the capture phase.
    addEventListener: (type: string, fn: (event: object) => void, capture?: boolean) => {
      assert.deepEqual([type, capture], ['keydown', true]);
      listeners.add(fn);
    },
    removeEventListener: (_type: string, fn: (event: object) => void, capture?: boolean) => {
      assert.equal(capture, true);
      listeners.delete(fn);
    },
  };
  /** 'ps' when the key was stopped, '' when it went on. */
  const down = (target: string, repeat: boolean, key = 'Enter') => {
    let calls = '';
    listeners.forEach(fn =>
      fn({ key, repeat, target, preventDefault: () => (calls += 'p'), stopPropagation: () => (calls += 's') }),
    );
    return calls;
  };
  const Page = () => {
    useHeldEnter();
    return null;
  };
  try {
    const r = render(h(Page));
    assert.equal(listeners.size, 1);
    // A repeat of a key that was down before the page was there.
    assert.equal(down('field', true), 'ps');
    assert.equal(down('field', false), '');
    // Its focus stays: it goes on being pressed.
    assert.equal(down('field', true), '');
    // The press moved the focus.
    assert.equal(down('row', true), 'ps');
    assert.equal(down('row', true), 'ps');
    // Let go and pressed again.
    assert.equal(down('row', false), '');
    assert.equal(down('row', true), '');
    // Other keys are left alone, and do not count as the press.
    assert.equal(down('cancel', false, 'Tab'), '');
    assert.equal(down('cancel', true, 'Tab'), '');
    assert.equal(down('cancel', true, ' '), '');
    assert.equal(down('row', true), '');
    act(() => r.unmount());
    assert.equal(listeners.size, 0);
    // A phone has no document.
    delete (globalThis as any).document;
    render(h(Page));
  } finally {
    (globalThis as any).document = held;
  }
});

check('the card and the bar height follow the design', () => {
  const heights: number[] = [];
  const Bar = () => {
    heights.push(useBarHeight()(6));
    return null;
  };
  for (const look of ['corporate', 'kids'] as const) {
    design(look);
    render(h(Bar));
    const r = render(h(PageCard, { padding: 12 }, h(RN.Text, null, 'x')));
    const card = styleOf(hosts(r, p => !!p.style)[0]);
    assert.equal(card.borderTopLeftRadius, look === 'corporate' ? '16px' : '8px');
    assert.equal(card.paddingTop, '12px');
  }
  assert.deepEqual(heights, [6, 8]);
});

done();
