/**
 * The question screens' sizes and result strip, rendered over react-native-web
 * (see src/components/ui/__tests__/a11yHarness.ts).
 *
 * Proves: at the corporate scale (1) every piece of the question kit draws with
 * the sizes it had before it could scale; at the kids scales it grows, with
 * Khmer line height at least 1.5 times the text; a short screen draws at scale
 * 1; the layout sums leave room for the larger caption rows; only the kids
 * design gets a mascot in the result strip, hidden from screen readers, and in
 * a browser has both mascots loaded before the first answer; the kids footer
 * offers "Show answer" only after the third wrong answer.
 *
 * Plain script run by `tsx` (package.json `test:kidsquestions`). Exits
 * non-zero on the first failure.
 */
import React from 'react';
import { act, assert, check, done, extra, h, render, RN, state, THEME } from '../../../../components/ui/__tests__/a11yHarness';
import { choiceQuestion } from '../../../../transforms/__tests__/contentFixtures';
import corporateTokens from '../../../../themes/tokens/corporate';
import kidsTokens from '../../../../themes/tokens/kids';
import { KitScaleContext } from '../../../../components/kit/kitText';
import { captionRowHeight } from '../../../../components/kit/compactTile';
import { imageOrderingLayout, TILE_CHROME, tileChrome } from '../ImageOrdering/imageOrderingLayout';
import { CARD_CAPTION, cardCaption, planHeight, planImageGrid, planWidth } from '../imageChoice/imageChoiceLogic';
import { bankPictureWidth, stackPlacedPicture } from '../matchingLogic';
import { kitScaleFor } from '../shellLayout';

extra['react-native-safe-area-context'] = { __esModule: true, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
extra['@react-navigation/bottom-tabs'] = { __esModule: true, BottomTabBarHeightContext: React.createContext(undefined) };
extra['@/assets'] = {
  __esModule: true,
  Images: { WellDone: { uri: 'mascot-correct' }, TryAgain: { uri: 'mascot-incorrect' } },
};
// The drag primitives pull in gesture-handler; these only render their children.
extra['@/components/drag'] = {
  __esModule: true,
  GripGlyph: () => h('span'),
  useDragToTarget: () => ({ active: null, guardPress: (fn: unknown) => fn, _: {} }),
  DragStage: (p: any) => h('div', null, p.children),
  DropTarget: (p: any) => h('div', null, p.children),
  Draggable: (p: any) => h('div', null, p.children),
  ReorderableList: (p: any) =>
    h('div', null, p.items.map((it: any, i: number) =>
      h('div', { key: it.id }, p.renderItem ? p.renderItem(it, i, {}) : it.content))),
};
extra['@/components/kit/audio/useReplayClip'] = { __esModule: true, useReplayClip: () => ({ play: async () => undefined }) };
extra['@/components/practices/PracticeFile'] = { __esModule: true, default: () => h('div') };
extra['@/components/layouts/ExpandedWithLayout'] = { __esModule: true, default: (p: any) => h('div', null, p.children) };

const KEYS = ['width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'fontSize', 'lineHeight', 'columnGap', 'rowGap', 'paddingLeft', 'paddingRight', 'padding', 'paddingVertical', 'paddingHorizontal', 'borderRadius'];
/** Every size a rendered piece draws with, as sorted "property:value" lines. */
function sheet(r: any): string[] {
  const out = new Set<string>();
  for (const n of r.root.findAll((x: any) => x.type === RN.View || x.type === RN.Text || x.type === 'svg' || x.type === 'img' || x.type === require('react-native-reanimated').default.View)) {
    if (n.type === 'svg') { out.add(`glyph:${n.props.width}x${n.props.height}`); continue; }
    const raw = typeof n.props.style === 'function' ? n.props.style({ pressed: false }) : n.props.style;
    const s = RN.StyleSheet.flatten(raw) ?? {};
    for (const k of KEYS) if (s[k] !== undefined) out.add(`${k}:${s[k]}`);
  }
  return [...out].sort();
}
const opt = (id: string, text: string, over: Record<string, unknown> = {}) => ({
  questionoptionid: id, questionoptiontext: text, questionoptionsequence: 1,
  questionoptioniscorrect: true, questionoptionfile: null, ...over,
});
const img = { filename: 'p.png', filetype: 6 };
const question = (options: unknown[]) => {
  const shape = { questiontext: 'ប្រាក់ចំណេញ ----- ។', questionheading: null, questionoptions: options, questiondistractors: [], questionfile: null };
  return { questionid: 'q', ...shape, questionobject: shape };
};
const body = { mode: 'practice', tries: 1, resetKey: 0, resultState: 'answering', disabled: false, marks: null, showAnswer: false, report: () => undefined, layout: null };
const PIECES: Record<string, () => React.ReactElement> = {
  option: () => h(require('../McqTextBody').default, { ...body, resultState: 'incorrect', marks: { a: 'correct' }, question: question([opt('a', 'ពាក្យ')]) }),
  pill: () => h(require('../../../../components/kit/ListenPill').default, { clipId: 'c', source: 'a.mp3' }),
  blank: () => h(require('../../../../components/kit/Slot').default, { variant: 'blank', state: 'empty', label: 'b' }),
  filledSlot: () => h(require('../../../../components/kit/Slot').default, { state: 'filled', content: 'ពាក្យ', label: 's', onPress: () => undefined }),
  correctSlot: () => h(require('../../../../components/kit/Slot').default, { state: 'correct', content: 'ពាក្យ', label: 's' }),
  activeSlot: () => h(require('../../../../components/kit/Slot').default, { state: 'active', label: 's' }),
  strip: () => h(require('../../../../components/kit/ResultStrip').default, { kind: 'incorrect', correctCount: 1, total: 2, onShowAnswer: () => undefined }),
  textTile: () => h(require('../../../../components/kit/MovableTile').default, { label: 'ពាក្យ', grip: true }),
  imageTile: () => h(require('../../../../components/kit/MovableTile').default, { variant: 'image', label: 'p', imageSource: 'p.png', badge: 1, state: 'correct' }),
  card: () => h(require('../imageChoice/ImageChoiceCard').default, { option: opt('a', 'pic', { questionoptionfile: img }), index: 0, count: 2, side: 120, frame: 8, compact: false, state: 'correct', selected: true, indicator: 'radio', role: 'radio', showAnswer: false, disabled: false, onPress: () => undefined }),
  matching: () => h(require('../Matching/MatchingBody').default, { ...body, question: question([
    opt('m1', 'ឆ្មា', { questionoptionfile: img, questionassociate: { questionassociatetext: 'មួក', questionassociatefile: null } }),
    opt('m2', 'ឆ្កែ', { questionassociate: { questionassociatetext: '', questionassociatefile: img } }),
  ]) }),
  fillBlank: () => h(require('../FillBlank/FillBlankBody').default, { ...body, question: question([opt('in', 'ចំណូល')]) }),
  ordering: () => h(require('../TextOrderingBody').default, { ...body, question: question([opt('a', 'ពាក្យ'), opt('b', 'ប្រយោគ')]) }),
};

/** Today's sizes (corporate, Khmer), read from the screens before they could scale. */
const AT_ONE: Record<string, string> = {
  option: 'borderRadius:12 borderRadius:16 columnGap:8 fontSize:15 glyph:14x14 height:24 minHeight:56 paddingHorizontal:16 paddingVertical:16 rowGap:12 rowGap:16 width:24',
  pill: 'borderRadius:16 borderRadius:999 columnGap:10 fontSize:14 glyph:14x14 height:32 height:44 lineHeight:24 paddingLeft:5 paddingRight:18 width:32',
  blank: 'borderRadius:10 fontSize:13 lineHeight:22 minHeight:44 minWidth:96 paddingHorizontal:10',
  filledSlot: 'borderRadius:12 columnGap:8 fontSize:15 glyph:12x12 height:24 lineHeight:26 minHeight:48 paddingHorizontal:8 width:24',
  correctSlot: 'borderRadius:12 columnGap:8 fontSize:15 glyph:18x18 height:18 lineHeight:26 minHeight:48 paddingHorizontal:8 width:18',
  activeSlot: 'borderRadius:12 height:20 minHeight:48 paddingHorizontal:8 width:2',
  strip: 'borderRadius:16 columnGap:12 fontSize:13 fontSize:15 glyph:28x28 height:1 height:28 lineHeight:22 lineHeight:24 paddingHorizontal:14 paddingVertical:10 rowGap:1 rowGap:10 width:1 width:28',
  textTile: 'borderRadius:12 columnGap:7 fontSize:17 lineHeight:30 minHeight:48 minWidth:48 paddingLeft:9 paddingRight:14',
  imageTile: 'borderRadius:10 borderRadius:14 borderRadius:16 fontSize:13 glyph:22x22 height:104 height:22 height:28 lineHeight:22 minHeight:44 minWidth:48 padding:6.5 paddingLeft:4 paddingRight:4 rowGap:6 width:100% width:22 width:28',
  card: 'borderRadius:10 borderRadius:11 borderRadius:16 fontSize:14 glyph:28x28 height:120 height:22 height:28 lineHeight:24 minHeight:48 minWidth:0 padding:6 paddingLeft:6 paddingRight:6 width:120 width:136 width:22 width:28',
  matching: 'borderRadius:10 borderRadius:12 borderRadius:16 columnGap:4 columnGap:7 columnGap:8 fontSize:11 fontSize:13 fontSize:16 fontSize:17 height:32 height:56 height:72 lineHeight:18 lineHeight:22 lineHeight:28 lineHeight:30 maxWidth:100% minHeight:44 minHeight:48 minHeight:60 minWidth:48 padding:5 padding:7 paddingHorizontal:12 paddingHorizontal:8 paddingLeft:4 paddingLeft:9 paddingRight:14 paddingRight:4 paddingVertical:8 rowGap:6 rowGap:8 width:100% width:32 width:50% width:56',
  fillBlank: 'borderRadius:10 borderRadius:12 borderRadius:16 columnGap:4 columnGap:7 columnGap:8 fontSize:13 fontSize:17 fontSize:18 height:20 lineHeight:22 lineHeight:29.7 lineHeight:30 maxWidth:100% minHeight:44 minHeight:48 minHeight:52 minWidth:48 minWidth:96 paddingHorizontal:10 paddingHorizontal:16 paddingLeft:9 paddingRight:14 paddingVertical:12 width:2',
  ordering: 'borderRadius:12 borderRadius:16 columnGap:7 fontSize:13 fontSize:17 lineHeight:22 lineHeight:30 minHeight:60 padding:14 paddingHorizontal:12 rowGap:12',
};
/** Sizes each piece must draw with at 1.35 (the kids tablet). */
const AT_TABLET: Record<string, string[]> = {
  option: ['minHeight:76', 'fontSize:20', 'width:32', 'glyph:19x19'],
  pill: ['height:59', 'height:43', 'columnGap:14', 'paddingLeft:7', 'paddingRight:24', 'fontSize:19', 'lineHeight:32', 'glyph:19x19'],
  blank: ['minHeight:59', 'minWidth:130'],
  filledSlot: ['minHeight:65', 'fontSize:20', 'lineHeight:35', 'width:32', 'glyph:16x16'],
  correctSlot: ['glyph:24x24'],
  activeSlot: ['height:27'],
  strip: ['fontSize:20', 'lineHeight:32', 'fontSize:18', 'lineHeight:30', 'glyph:38x38'],
  textTile: ['fontSize:23', 'lineHeight:41', 'minHeight:65', 'minWidth:65'],
  imageTile: ['minHeight:60', 'width:38', 'fontSize:18', 'glyph:30x30', 'minWidth:65'],
  card: ['fontSize:19', 'lineHeight:32', 'minHeight:65', 'width:38', 'width:30'],
  matching: ['fontSize:15', 'fontSize:22', 'lineHeight:38', 'minHeight:81', 'width:76', 'height:76', 'height:97'],
  fillBlank: ['fontSize:24', 'minHeight:70', 'minHeight:65', 'fontSize:23', 'lineHeight:41'],
  ordering: ['minHeight:81', 'fontSize:18', 'lineHeight:30'],
};

/**
 * The texts drawn without a line height, so with none to check, by testID or
 * else by their words. Any other text without one turns the check red.
 */
const NO_LINE_HEIGHT: Record<string, string[]> = {
  // The answers of multiple choice, text (templates 1 and 3).
  option: ['ពាក្យ'],
  // The strip's button and its hidden announcement.
  strip: ['screen.practice.showAnswerButton', 'announcer-region'],
  // The position number on a picture.
  imageTile: ['1'],
};

function draw(name: string, scale: number) {
  const r = render(h(KitScaleContext.Provider, { value: scale }, PIECES[name]()));
  const sizes = sheet(r);
  const texts = r.root
    .findAll((x: any) => x.type === RN.Text)
    .map((x: any) => {
      const words = [x.props.children].flat().filter((c: unknown) => typeof c === 'string' || typeof c === 'number').join('');
      return { name: x.props.testID ?? words, style: RN.StyleSheet.flatten(x.props.style) ?? {} };
    });
  const lines: Array<[number, number]> = texts
    .filter(t => t.style.fontSize !== undefined && t.style.lineHeight !== undefined)
    .map(t => [t.style.fontSize, t.style.lineHeight]);
  const without: string[] = texts.filter(t => t.style.lineHeight === undefined).map(t => t.name);
  r.unmount();
  return { sizes, lines, without };
}

state.language = 'km';

check('at scale 1 every piece draws with the sizes it had', () => {
  for (const name of Object.keys(PIECES)) {
    assert.equal(draw(name, 1).sizes.join(' '), AT_ONE[name], name);
  }
});

check('at 1.35 every piece grows', () => {
  for (const name of Object.keys(PIECES)) {
    const { sizes } = draw(name, 1.35);
    for (const size of AT_TABLET[name]) assert.ok(sizes.includes(size), `${name}: ${size} in ${sizes.join(' ')}`);
  }
});

check('Khmer line height is at least 1.5 times the text, at every scale', () => {
  for (const name of Object.keys(PIECES)) {
    for (const scale of [1, 1.2, 1.35]) {
      const { lines, without } = draw(name, scale);
      assert.deepEqual(without, NO_LINE_HEIGHT[name] ?? [], `${name} at ${scale}: texts without a line height`);
      for (const [size, line] of lines) {
        assert.ok(line / size >= 1.5, `${name} at ${scale}: ${size}/${line}`);
      }
    }
  }
});

// The box holding a placed picture answer, after a tap on the chip and its slot.
function placedPictureBox(scale: number, availableWidth: number) {
  const Matching = require('../Matching/MatchingBody').default;
  const q = question([
    opt('m1', 'ឆ្មា', { questionassociate: { questionassociatetext: '', questionassociatefile: img } }),
    opt('m2', 'ឆ្កែ', { questionassociate: { questionassociatetext: 'មួក', questionassociatefile: null } }),
  ]);
  const layout = { availableWidth, availableHeight: 500, compact: false };
  const r = render(h(KitScaleContext.Provider, { value: scale }, h(Matching, { ...body, showAnswer: true, layout, question: q })));
  const thumbs = r.root.findAll((x: any) => x.type === 'img');
  assert.equal(thumbs.length, 1, 'the revealed picture answer');
  let node = thumbs[0].parent;
  while (node && !(node.type === RN.View && RN.StyleSheet.flatten(node.props.style)?.borderRadius === 12)) node = node.parent;
  const direction = RN.StyleSheet.flatten(node!.props.style).flexDirection;
  r.unmount();
  return direction;
}

check('matching: on a phone at a larger scale a picture answer has its words under it', () => {
  assert.equal(stackPlacedPicture(1, 300), false);
  assert.equal(stackPlacedPicture(1.2, 328), true);
  assert.equal(stackPlacedPicture(1.35, 720), false);
  assert.equal(stackPlacedPicture(1.2, undefined), false);
  assert.equal(placedPictureBox(1.2, 328), 'column');
  assert.equal(placedPictureBox(1, 328), 'row');
  assert.equal(placedPictureBox(1.35, 720), 'row');
});

/** The border colours a text option and a picture card draw in a state, in a design's colours. */
function answerBorders(tokens: typeof kidsTokens, chosen: 'selected' | 'correct' | 'incorrect') {
  const before = (THEME as any).colors;
  (THEME as any).colors = tokens.colors;
  const edges = (element: React.ReactElement) => {
    const r = render(element);
    const found = r.root
      .findAll((x: any) => x.type === RN.View || x.type === require('react-native-reanimated').default.View)
      .map((x: any) => RN.StyleSheet.flatten(x.props.style) ?? {});
    r.unmount();
    // The option's own frame (2 wide in every chosen state), then its radio ring.
    return {
      frame: found.filter((s: any) => s.borderWidth === 2).map((s: any) => s.borderColor),
      ring: found.filter((s: any) => s.borderWidth >= 5).map((s: any) => s.borderColor),
    };
  };
  const text = edges(h(require('../../../../components/ui/QuizOption').default, { label: 'ពាក្យ', state: chosen, onPress: () => undefined }));
  const picture = edges(h(require('../imageChoice/ImageChoiceCard').default, { option: opt('a', 'pic', { questionoptionfile: img }), index: 0, count: 2, side: 120, frame: 8, compact: false, state: chosen, selected: true, indicator: 'radio', role: 'radio', showAnswer: false, disabled: false, onPress: () => undefined }));
  (THEME as any).colors = before;
  return { text, picture };
}

check('a picked answer: blue in the kids design, as it was in corporate, right and wrong unchanged', () => {
  const kids = answerBorders(kidsTokens, 'selected');
  assert.deepEqual(kids.text, { frame: ['#0B5FFF'], ring: ['#0B5FFF'] });
  assert.deepEqual(kids.picture, { frame: ['#0B5FFF'], ring: ['#0B5FFF'] });
  const corporate = answerBorders(corporateTokens, 'selected');
  assert.deepEqual(corporate.text, { frame: ['#22DB8D'], ring: ['#078A95'] });
  assert.deepEqual(corporate.picture, { frame: ['#22DB8D'], ring: ['#078A95'] });
  for (const tokens of [kidsTokens, corporateTokens]) {
    for (const [state_, edge] of [['correct', '#22DB8D'], ['incorrect', tokens.colors.error]] as const) {
      const drawn = answerBorders(tokens, state_);
      assert.deepEqual(drawn.text.frame, [edge], `text ${state_}`);
      assert.deepEqual(drawn.picture.frame, [edge], `picture ${state_}`);
    }
  }
});

// ---- the shell --------------------------------------------------------------

const Shell = require('../CorporateQuestionShell').default;
const Body = require('../McqTextBody').default;
const realNow = Date.now;
// The shell ignores taps for 500 ms after its buttons appear (a new question,
// or a new result state): each press here moves the clock on first.
let later = 0;

function shell(design: 'corporate' | 'kids') {
  state.isCorporate = design === 'corporate';
  (THEME as any).kitScale = design === 'corporate' ? { phone: 1, tablet: 1 } : { phone: 1.35, tablet: 1.35 };
  const r = render(
    h(Shell, {
      Body,
      question: choiceQuestion(),
      mode: 'practice',
      currentQuestionIndex: 1,
      maxQuestion: 2,
      onSubmit: () => undefined,
      onContinue: () => undefined,
    }),
  );
  // The shell's two measurements: the ScrollView's viewport, and the plain
  // wrapper round the question card (the innermost measured view holding it).
  const measure = (height: number, width = 390) => {
    const layout = (h_: number) => ({ nativeEvent: { layout: { x: 0, y: 0, width, height: h_ } } });
    const [viewport] = r.root.findAll((x: any) => x.props.testID === 'question-scroll' && typeof x.props.onLayout === 'function');
    const card = r.root
      .findAll((x: any) => x.type === RN.View && typeof x.props.onLayout === 'function' && x.findAll((c: any) => c.props.testID === 'question-card').length > 0)
      .pop()!;
    act(() => viewport.props.onLayout(layout(height)));
    act(() => card.props.onLayout(layout(100)));
  };
  const press = (testID: string) => {
    const node = r.root.findAll((x: any) => x.props?.testID === testID && typeof x.props.onPress === 'function')[0];
    assert.ok(node, `${testID} is offered`);
    later += 5000;
    Date.now = () => realNow() + later;
    act(() => node.props.onPress());
    Date.now = realNow;
  };
  const offered = () =>
    ['result-showAnswer', 'result-tryAgain'].filter(id => r.root.findAll((x: any) => x.props?.testID === id).length > 0);
  const picture = () => r.root.findAll((x: any) => x.type === 'img' && x.props.testID === 'result-strip-picture');
  const headingSize = () =>
    RN.StyleSheet.flatten(r.root.findAll((x: any) => x.type === RN.Text && x.props.testID === 'question-heading')[0].props.style).fontSize;
  return { r, measure, press, offered, picture, headingSize };
}

// The app's theme takes its type sizes from Metrics; the harness theme lacks this one.
(THEME.fontSizes as any).subtitle = 18;
const SUBTITLE = 18;

check('the shell draws at the theme scale, and at 1 on a short screen', () => {
  assert.equal(kitScaleFor(false, 1.35), 1.35);
  assert.equal(kitScaleFor(true, 1.35), 1);
  assert.equal(kitScaleFor(false, 1), 1);
  const kids = shell('kids');
  kids.measure(700);
  assert.equal(kids.headingSize(), Math.round(SUBTITLE * 1.35));
  kids.measure(260);
  assert.equal(kids.headingSize(), 17, 'the compact heading, unscaled');
  kids.r.unmount();
  const corporate = shell('corporate');
  corporate.measure(700);
  assert.equal(corporate.headingSize(), SUBTITLE);
  corporate.r.unmount();
});

check('kids: a mascot in the result strip, hidden from screen readers', () => {
  const kids = shell('kids');
  kids.measure(700);
  kids.press('footer-submit');
  const [mascot] = kids.picture();
  assert.ok(mascot, 'drawn');
  assert.deepEqual(mascot.props.source, { uri: 'mascot-incorrect' });
  assert.equal(mascot.props['aria-hidden'], true);
  assert.equal(mascot.props.importantForAccessibility, 'no-hide-descendants');
  const { width, height, marginVertical } = RN.StyleSheet.flatten(mascot.props.style);
  assert.equal(width, height, 'square, as the drawings are');
  assert.equal(height + 2 * marginVertical, 56, 'the strip is no taller for it');
  kids.press('result-tryAgain');
  // '12' is the right answer, wherever the shuffle put it.
  const right = kids.r.root.findAll(
    (x: any) => /^answer-option-\d+$/.test(x.props?.testID ?? '') && x.props.accessibilityLabel === '12' && typeof x.props.onPress === 'function',
  )[0];
  kids.press(right.props.testID);
  kids.press('footer-submit');
  assert.deepEqual(kids.picture()[0].props.source, { uri: 'mascot-correct' });
  kids.r.unmount();
});

check('no mascot for corporate, nor on a short screen', () => {
  const corporate = shell('corporate');
  corporate.measure(700);
  corporate.press('footer-submit');
  assert.ok(corporate.r.root.findAll((x: any) => x.props?.testID === 'result-strip').length > 0, 'the strip shows');
  assert.equal(corporate.picture().length, 0);
  corporate.r.unmount();
  const kids = shell('kids');
  kids.measure(260);
  kids.press('footer-submit');
  assert.ok(kids.r.root.findAll((x: any) => x.props?.testID === 'result-strip').length > 0, 'the strip shows');
  assert.equal(kids.picture().length, 0);
  kids.r.unmount();
});

check('kids in a browser: both answer pictures are on the page from the first question on, unseen; none for corporate or the installed app', () => {
  extra['@/screens/Practice/Corporate/registry'] = { __esModule: true, resolveQuestionModule: () => () => h('span') };
  const PracticeContent = require('../../../../components/practices/PracticeContent').default;
  const at = (currentQuestionIndex: number) => h(PracticeContent, { question: choiceQuestion(), currentQuestionIndex, maxQuestion: 2 });
  // PracticeContent logs every question it shows.
  const log = console.log;
  console.log = () => undefined;
  for (const [design, os, wanted] of [
    ['kids', 'web', ['mascot-correct', 'mascot-incorrect']],
    ['kids', 'android', []],
    ['corporate', 'web', []],
  ] as const) {
    state.isCorporate = design === 'corporate';
    state.os = os;
    const r = render(at(1));
    for (const index of [1, 2]) {
      act(() => r.update(at(index)));
      const pictures = r.root.findAll(n => n.type === 'img');
      assert.deepEqual(pictures.map(n => n.props.source.uri), wanted, `${design} ${os}, question ${index}`);
      for (const picture of pictures) {
        const box = RN.StyleSheet.flatten(picture.parent!.parent!.props.style);
        assert.equal(box.display, 'none');
      }
    }
    r.unmount();
  }
  console.log = log;
  state.isCorporate = false;
  state.os = 'web';
});

check('kids: Try again after wrong 1 and 2, Show answer after wrong 3', () => {
  const kids = shell('kids');
  for (const wrong of [1, 2]) {
    kids.press('footer-submit');
    assert.deepEqual(kids.offered(), ['result-tryAgain'], `after wrong ${wrong}`);
    kids.press('result-tryAgain');
  }
  kids.press('footer-submit');
  assert.deepEqual(kids.offered(), ['result-showAnswer'], 'after wrong 3');
  kids.r.unmount();
});

check('corporate: Show answer and Try again after wrong 1', () => {
  const corporate = shell('corporate');
  corporate.press('footer-submit');
  assert.deepEqual(corporate.offered(), ['result-showAnswer', 'result-tryAgain']);
  corporate.r.unmount();
});

check('kids at 320 wide: Retry gives its icon\'s room to Submit, and only there', () => {
  const retryIcon = (design: 'corporate' | 'kids', width: number) => {
    const q = shell(design);
    q.measure(700, width);
    const [retry] = q.r.root.findAll((x: any) => x.props?.testID === 'footer-retry' && x.props.label !== undefined);
    const drawn = Boolean(retry.props.icon);
    q.r.unmount();
    return drawn;
  };
  assert.equal(retryIcon('kids', 320), false);
  assert.equal(retryIcon('kids', 329), false);
  assert.equal(retryIcon('kids', 330), true);
  assert.equal(retryIcon('kids', 360), true);
  assert.equal(retryIcon('corporate', 320), true);
});

// ---- the layout sums ---------------------------------------------------------

check('picture ordering: the caption row grows with the scale, and the rows still fit', () => {
  assert.equal(tileChrome(1), TILE_CHROME);
  assert.equal(captionRowHeight(1), 44);
  const args = { availableWidth: 350, availableHeight: 600, gridTop: 80, count: 6, compact: false };
  assert.deepEqual(imageOrderingLayout({ ...args, scale: 1 }), imageOrderingLayout(args));
  // Beyond its picture a tile is 20 of frame and gap, plus the caption row
  // as drawn: written out here, so the sum is not checked against itself.
  for (const [scale, chrome] of [[1.2, 73], [1.35, 80]]) {
    assert.equal(tileChrome(scale), chrome);
    const plan = imageOrderingLayout({ ...args, scale });
    const rows = Math.ceil(args.count / plan.columns);
    const used = rows * (plan.imageHeight + chrome) + (rows - 1) * plan.gap;
    assert.ok(used <= args.availableHeight - args.gridTop, `at ${scale}: ${used}`);
    assert.ok(captionRowHeight(scale) >= 2 * Math.round(22 * scale), 'two Khmer lines');
  }
});

check('picture choice: the caption row grows with the scale, and the grid still fits', () => {
  assert.equal(cardCaption(1), CARD_CAPTION);
  const layout = { availableWidth: 350, availableHeight: 380, compact: false };
  const args = { count: 4, breakpointSize: 150, layout };
  assert.deepEqual(planImageGrid({ ...args, scale: 1 }), planImageGrid(args));
  // The gap above the caption row (6) and the row itself (48, scaled).
  for (const [scale, caption] of [[1.2, 64], [1.35, 71]]) {
    assert.equal(cardCaption(scale), caption);
    const plan = planImageGrid({ ...args, scale });
    const used = 2 * (plan.side + 2 * plan.frame + caption) + plan.gap;
    assert.ok(used <= layout.availableHeight, `at ${scale}: ${used}`);
    assert.equal(planHeight(plan, 4, scale), used);
  }
});

check('picture choice: at a larger scale a caption card is wide enough for a word, and never wider than its column', () => {
  const layout = { availableWidth: 358, availableHeight: 300, compact: false };
  const args = { count: 3, breakpointSize: 150, layout };
  const corporate = planImageGrid(args);
  assert.equal(corporate.cardWidth, undefined, 'corporate: the card is its picture and frame');
  const kids = planImageGrid({ ...args, scale: 1.2 });
  assert.equal(kids.cardWidth, 173, 'the column: (358 - 12) / 2');
  assert.ok(planWidth(kids) <= layout.availableWidth);
  const tablet = planImageGrid({ ...args, layout: { ...layout, availableWidth: 720 }, scale: 1.35 });
  assert.equal(tablet.cardWidth, 203);
});

check('picture choice: the screen gives its cards that width', () => {
  const Grid = require('../imageChoice/McqImageBody').default;
  const pictures = question([opt('a', 'ឆ្មា', { questionoptionfile: img }), opt('b', 'ឆ្កែ', { questionoptionfile: img }), opt('c', 'ត្រី', { questionoptionfile: img })]);
  const layout = { availableWidth: 358, availableHeight: 300, compact: false };
  const widths = (scale: number) => {
    const r = render(h(KitScaleContext.Provider, { value: scale }, h(Grid, { ...body, layout, question: pictures })));
    const found = r.root
      .findAll((x: any) => x.type === RN.View)
      .map((x: any) => RN.StyleSheet.flatten(x.props.style)?.width);
    r.unmount();
    return found;
  };
  assert.equal(widths(1.2).filter((w: unknown) => w === 173).length, 3);
  assert.equal(widths(1).filter((w: unknown) => w === 173).length, 0);
});

check('matching: a picture answer grows, but two still fit side by side', () => {
  assert.equal(bankPictureWidth(1, 300), 150);
  assert.equal(bankPictureWidth(1.35, undefined), 150);
  assert.equal(bankPictureWidth(1.35, 720), 203);
  for (const width of [328, 358]) {
    const each = bankPictureWidth(1.35, width);
    assert.ok(2 * each + 10 + 12 <= width, `${width}: ${each}`);
  }
});

// ---- the legacy footer -------------------------------------------------------

check('the legacy footer (fractions, prototypes) is the same in both designs', () => {
  const Footer = require('../../../../components/practices/PracticeFooter').default;
  for (const corporate of [true, false]) {
    state.isCorporate = corporate;
    for (const hideRetry of [false, true]) {
      const r = render(h(Footer, { currentQuestionIndex: 1, maxQuestion: 4, onSubmit: () => undefined, onRetry: () => undefined, hideRetry }));
      const ids = new Set(r.root.findAll((x: any) => /^footer-/.test(x.props?.testID ?? '')).map((x: any) => x.props.testID));
      assert.deepEqual([...ids].sort(), hideRetry ? ['footer-submit'] : ['footer-retry', 'footer-submit']);
      assert.ok(!JSON.stringify(r.toJSON()).includes('1/4'), 'the counter is in the header');
      r.unmount();
    }
  }
});

done();
