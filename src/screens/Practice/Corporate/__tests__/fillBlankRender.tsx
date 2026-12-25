/**
 * FillBlankBody rendered (react-test-renderer over react-native-web, see
 * src/components/practices/__tests__/nativeStubs.ts), with stand-ins for the
 * drag primitives that hand the test the body's drop handler. It proves the
 * wiring the pure tests cannot: a drop ends where the same taps end (same
 * blanks, same hint, same graded answer), a hold that never moved is a tap,
 * and drag is offered only where it works (free bank words and filled
 * blanks, never once the question is locked).
 *
 * Plain script run by `tsx` (package.json `test:fillblank`). Exits non-zero
 * on the first failed check.
 */
import '../../../../components/practices/__tests__/nativeStubs';
import Module from 'node:module';
import assert from 'node:assert/strict';
import React from 'react';

const h = React.createElement;
const drag: {
  opts: any;
  draggables: Record<string, boolean>;
  /** The style each drag primitive was last given, by its id. */
  styles: Record<string, any>;
  renderLifted: (id: string) => any;
} = { opts: null, draggables: {}, styles: {}, renderLifted: () => null };
const fileProps: any[] = [];
/** What the box round the question's picture or sound button was given. */
const boxProps: any[] = [];
const t = (key: string, o?: Record<string, unknown>) => (o ? `${key}${JSON.stringify(o)}` : key);
const extra: Record<string, unknown> = {
  'react-i18next': { __esModule: true, useTranslation: () => ({ t }) },
  '@/redux': { __esModule: true, useAppSelector: () => 'en' },
  '@/redux/slices': { __esModule: true, getSelectedLanguage: () => 'en' },
  '@/components/drag': {
    __esModule: true,
    GripGlyph: () => h('span'),
    useDragToTarget: (opts: any) => {
      drag.opts = opts;
      return { active: null, guardPress: (fn: any) => fn, _: {} };
    },
    DragStage: (p: any) => {
      drag.renderLifted = p.renderLifted;
      return h('div', null, p.children);
    },
    DropTarget: (p: any) => {
      drag.styles[`target ${p.id}`] = p.style;
      return h('div', null, p.children);
    },
    Draggable: (p: any) => {
      drag.draggables[p.id] = !!(p.enabled ?? true);
      drag.styles[`drag ${p.id}`] = p.style;
      return h('div', null, p.children);
    },
  },
  '@/components/kit/audio/useReplayClip': { __esModule: true, useReplayClip: () => ({ play: async () => undefined }) },
  '@/components/practices/PracticeFile': { __esModule: true, default: (p: any) => { fileProps.push(p); return h('div'); } },
  '@/components/layouts/ExpandedWithLayout': { __esModule: true, default: (p: any) => { boxProps.push(p); return h('div', null, p.children); } },
  'expo-av': { __esModule: true, Audio: { Sound: class { unloadAsync = async () => undefined; loadAsync = async () => undefined; } } },
};
const anyModule = Module as any;
const load = anyModule._load;
anyModule._load = function (request: string, ...rest: unknown[]) {
  if (request in extra) return extra[request];
  return load.call(this, request, ...rest);
};

// eslint-disable-next-line import/first
import TestRenderer, { act, ReactTestRenderer } from 'react-test-renderer';
// eslint-disable-next-line import/first
import { loadNative, nativeStyle } from '../../../../components/__tests__/nativeStyle';

let passed = 0;
function check(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`ok  ${name}`);
  } catch (e) {
    console.error(`FAIL ${name}`);
    throw e;
  }
}

const opt = (id: string, text: string, seq: number) => ({
  questionoptionid: id,
  questionoptiontext: text,
  questionoptionsequence: seq,
  questionoptioniscorrect: true,
  questionoptionfile: null,
});
const question = {
  questionid: 'q',
  questiontext: 'Profit is ----- minus -----.',
  questionobject: {
    questionoptions: [opt('in', 'income', 1), opt('ex', 'expenses', 2)],
    questiondistractors: [{ questiondistractorid: 'sa', questiondistractortext: 'savings' }],
    questionfile: null,
  },
};

function main() {
  const FillBlankBody = require('../FillBlank/FillBlankBody').default;
  const reports: Array<{ ready: boolean; evaluate: () => any }> = [];
  const report = (r: any) => reports.push(r);
  const props = (over: Record<string, unknown> = {}) => ({
    question, mode: 'practice', tries: 1, resetKey: 0, resultState: 'answering',
    disabled: false, marks: null, showAnswer: false, report, ...over,
  });
  const render = () => {
    let r!: ReactTestRenderer;
    act(() => {
      r = TestRenderer.create(h(FillBlankBody, props()));
    });
    return r;
  };
  const pressable = (r: ReactTestRenderer, id: string) =>
    r.root.findAll(n => n.props?.testID === id && typeof n.props.onPress === 'function')[0];
  const tap = (r: ReactTestRenderer, id: string) => act(() => pressable(r, id).props.onPress({}));
  // The host Pressable (the element with the label), not the Slot component.
  const blanks = (r: ReactTestRenderer) =>
    [0, 1].map(i => {
      const n = r.root.findAll(x => x.props?.testID === `fill-blank-${i}` && typeof x.props.accessibilityLabel === 'string')[0];
      assert.ok(n, `blank ${i} has a labelled element`);
      return n.props.accessibilityLabel as string;
    });
  const hint = (r: ReactTestRenderer) =>
    r.root.findAll(n => n.props?.testID === 'fill-blank-hint' && typeof n.props.children === 'string')[0]?.props.children;
  const last = () => reports[reports.length - 1];

  check('a drag ends where the same taps end (fill, replace, swap, back to the bank, drop nowhere)', () => {
    // Taps: income -> blank 1 (tap blank 1 first), savings -> blank 0,
    // savings out, expenses in, then income and expenses swapped by taps.
    reports.length = 0;
    const rt = render();
    tap(rt, 'fill-blank-1'); tap(rt, 'fill-tile-in');          // [_, income]
    tap(rt, 'fill-tile-sa');                                  // [savings, income]
    tap(rt, 'fill-blank-0'); tap(rt, 'fill-tile-ex');         // [expenses, income]
    tap(rt, 'fill-blank-0'); tap(rt, 'fill-blank-1');         // [_, _] (active 1)
    tap(rt, 'fill-blank-1'); tap(rt, 'fill-tile-ex');         // [_, expenses]
    tap(rt, 'fill-blank-0'); tap(rt, 'fill-tile-in');         // [income, expenses]
    const want = { blanks: blanks(rt), hint: hint(rt), ready: last().ready, ev: last().evaluate() };
    act(() => rt.unmount());

    reports.length = 0;
    const rd = render();
    const drop = (id: string, target: string | null) => act(() => drag.opts.onDrop(id, target));
    drop('bank:in', 'blank:1');
    drop('bank:sa', 'blank:0');
    drop('bank:ex', 'blank:0');        // onto a filled blank: savings back to the bank
    drop('blank:0', null);             // nowhere: nothing moves
    drop('bank:sa', 'bank');           // a bank word onto the bank: nothing
    drop('blank:0', 'blank:1');        // swap: [income, expenses]
    assert.deepEqual(
      { blanks: blanks(rd), hint: hint(rd), ready: last().ready, ev: last().evaluate() },
      want,
    );
    assert.equal(want.ev.iscorrect, true);
    // And back to the bank empties the blank, as tapping it does.
    drop('blank:1', 'bank');
    assert.equal(last().ready, false);
    assert.match(blanks(rd)[1], /a11yActive|a11yEmpty/);
    act(() => rd.unmount());
  });

  check('a hold that never moved is a tap on what was held', () => {
    const r = render();
    act(() => drag.opts.onHoldTap('bank:ex'));
    assert.match(blanks(r)[0], /expenses/);
    act(() => drag.opts.onHoldTap('blank:0'));
    assert.doesNotMatch(blanks(r)[0], /expenses/);
    act(() => r.unmount());
  });

  check('drag is offered only where it works: free bank words and filled blanks, never once locked', () => {
    const r = render();
    drag.draggables = {}; // only what the next render draws
    tap(r, 'fill-tile-in');
    assert.equal(drag.draggables['blank:0'], true, 'a filled blank drags');
    assert.equal(drag.draggables['blank:1'], false, 'an empty blank does not');
    assert.equal(drag.draggables['bank:ex'], true, 'a free word drags');
    assert.equal(drag.draggables['bank:in'], undefined, 'a used word is a ghost with no drag');
    assert.equal(drag.opts.enabled, true);
    drag.draggables = {};
    act(() => r.update(h(FillBlankBody, props({ resultState: 'incorrect', marks: { in: 'correct' } }))));
    assert.equal(drag.opts.enabled, false);
    assert.ok(Object.values(drag.draggables).every(v => v === false), JSON.stringify(drag.draggables));
    act(() => r.unmount());
  });

  check('an attached question audio file is named for what it is (kit.audio.listenAttachmentA11y)', () => {
    fileProps.length = 0;
    const withFile = { ...question, questionobject: { ...question.questionobject, questionfile: { filename: 'clip.mp3' } } };
    let r!: ReactTestRenderer;
    act(() => {
      r = TestRenderer.create(h(FillBlankBody, props({ question: withFile })));
    });
    assert.ok(fileProps.length > 0, 'PracticeFile is drawn for a question with an audio file');
    assert.equal(fileProps[fileProps.length - 1].accessibilityLabel, 'kit.audio.listenAttachmentA11y');
    act(() => r.unmount());
  });

  check('a long word in the bank: the row is no wider than it, the used word\'s ghost may shrink, punctuation does not', () => {
    const r = render();
    const RNW = require('react-native-web');
    const flat = RNW.StyleSheet.flatten;
    const views = () => r.root.findAll(n => n.type === RNW.View);
    // The row that holds a word (and its sound button) in the bank.
    const row = views().filter(n => flat(n.props.style)?.columnGap === 4 && n.findAll(c => c.props?.testID === 'fill-tile-in').length > 0);
    assert.equal(row.length, 1);
    assert.equal(flat(row[0].props.style).maxWidth, '100%');
    const textStyle = (text: string) => flat(r.root.findAll(n => n.type === RNW.Text && n.props.children === text)[0].props.style);
    assert.equal(textStyle('.').flexShrink, 0, 'punctuation glued to a blank keeps its width');
    assert.equal(textStyle('minus').flexShrink, 1, 'a word on its own may shrink');
    tap(r, 'fill-tile-in');
    const [ghost] = views().filter(n => n.props.testID === 'fill-tile-in');
    assert.equal(flat(ghost.props.style).flexShrink, 1);
    act(() => r.unmount());
  });

  check('a long word: its tile and blank may shrink; its ghost and lifted copy keep the shape the tile had', () => {
    const r = render();
    const flat = require('react-native-web').StyleSheet.flatten;
    const View = require('react-native-web').View;
    const laidOut = (width: number, height: number) => {
      const wrapper = r.root
        .findAll(n => n.type === View && typeof n.props.onLayout === 'function' && n.findAll(c => c.props?.testID === 'fill-tile-in').length > 0)
        .pop()!;
      act(() => wrapper.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width, height } } }));
    };
    const ghostHeight = () => {
      const [ghost] = r.root.findAll(n => n.type === View && n.props.testID === 'fill-tile-in');
      return flat(ghost.props.style).minHeight;
    };
    assert.equal(flat(drag.styles['drag bank:in']).flexShrink, 1);
    assert.equal(flat(drag.styles['target blank:0']).flexShrink, 1);
    assert.equal(drag.renderLifted('bank:in').props.style.maxWidth, undefined, 'not laid out yet');
    // One line: the ghost is the 48 it always was.
    laidOut(120, 48);
    assert.equal(drag.renderLifted('bank:in').props.style.maxWidth, 122);
    // On the web it takes its natural width inside that limit, at any edge.
    assert.equal(drag.renderLifted('bank:in').props.style.width, 'max-content');
    // And fills the frame it is carried in, which is as wide as a blank.
    assert.equal(drag.renderLifted('bank:in').props.style.minWidth, '100%');
    tap(r, 'fill-tile-in');
    assert.equal(ghostHeight(), 48);
    assert.equal(drag.renderLifted('blank:0').props.style.maxWidth, 122, 'from the blank, the same tile');
    assert.equal(drag.renderLifted('blank:0').props.style.width, 'max-content', 'and its natural width on the web');
    // A short word in a wider blank: the copy may still be as wide as the blank.
    const blankLaidOut = (width: number) => {
      const wrapper = r.root
        .findAll(n => n.type === View && typeof n.props.onLayout === 'function' && n.findAll(c => c.props?.testID === 'fill-blank-0').length > 0)
        .pop()!;
      act(() => wrapper.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width, height: 44 } } }));
    };
    blankLaidOut(150);
    assert.equal(drag.renderLifted('blank:0').props.style.maxWidth, 150);
    blankLaidOut(96);
    // Wrapped onto three lines: the ghost is that tall.
    tap(r, 'fill-blank-0');
    laidOut(320, 112);
    tap(r, 'fill-tile-in');
    assert.equal(ghostHeight(), 112);
    act(() => r.unmount());
  });

  check('on a phone the lifted word has no natural width: its layout does not need it', () => {
    const { Platform } = require('react-native-web');
    const web = Platform.OS;
    Platform.OS = 'android';
    // Loaded again, so the constant is read as a phone reads it.
    for (const k of Object.keys(require.cache)) if (/naturalWidth|FillBlankBody/.test(k)) delete require.cache[k];
    try {
      const PhoneBody = require('../FillBlank/FillBlankBody').default;
      let r!: ReactTestRenderer;
      act(() => {
        r = TestRenderer.create(h(PhoneBody, props()));
      });
      const style = drag.renderLifted('bank:in').props.style;
      assert.equal(style.width, undefined);
      assert.equal(style.minWidth, undefined);
      assert.equal(style.transform.length, 1, 'still the copy');
      act(() => r.unmount());
    } finally {
      Platform.OS = web;
    }
  });

  check("on the phone the question's picture or sound button stands in the middle of its box, not at the left", () => {
    boxProps.length = 0;
    let r!: ReactTestRenderer;
    act(() => {
      r = TestRenderer.create(h(FillBlankBody, props({ question: { ...question, questionobject: { ...question.questionobject, questionfile: { filename: 'picture.png' } } } })));
    });
    assert.ok(boxProps.length > 0, 'the box is drawn for a question with a file');
    const { children, ...given } = boxProps[boxProps.length - 1];
    const style = nativeStyle(loadNative('../layouts/ExpandedWithLayout'), given);
    assert.equal(style.alignItems, 'center');
    assert.equal(style.justifyContent, 'center');
    assert.equal(style.borderWidth, 1);
    act(() => r.unmount());
  });

  console.log(`fillBlankRender: ${passed} checks passed`);
}
main();
