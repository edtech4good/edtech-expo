/**
 * Long words in word ordering, rendered: the real TextOrderingBody and
 * ReorderableList over react-native-web (see
 * src/components/ui/__tests__/a11yHarness.ts), with stand-ins for the gesture
 * and animation libraries. It pins the style rules that let a long word wrap
 * (the layout itself is a browser's or a device's to check): a tile is never
 * wider than its row, the word shrinks beside the grip, and the copy under the
 * finger is no wider than the tile. On the web that copy also takes its natural
 * width, so an ordinary word does not break near the right edge.
 *
 * Plain script run by `tsx` (package.json `test:ordering`). Exits non-zero on
 * the first failure.
 */
import React from 'react';
import { act, assert, check, done, extra, h, render, RN, state } from '../../../../components/ui/__tests__/a11yHarness';

// Every pan's onStart, in the order the tiles were drawn (three pans a tile).
const starts: Array<(e: object) => void> = [];
const gesture = (): any => {
  const g: any = new Proxy(
    {},
    { get: (_t, key) => (arg: any) => (key === 'onStart' && starts.push(arg), g) },
  );
  return g;
};
extra['react-native-gesture-handler'] = {
  __esModule: true,
  Gesture: { Pan: gesture, Tap: gesture, Race: () => ({}) },
  GestureDetector: (p: any) => p.children,
};
extra['react-native-reanimated'] = {
  __esModule: true,
  default: { View: (p: any) => h(RN.View, p) },
  runOnJS: (f: unknown) => f,
  useAnimatedStyle: (f: () => object) => f(),
  useSharedValue: (value: unknown) => ({ value }),
};
(globalThis as any).requestAnimationFrame ??= () => 0;
(globalThis as any).cancelAnimationFrame ??= () => undefined;

const word = (id: string, text: string, seq: number) => ({
  questionoptionid: id, questionoptiontext: text, questionoptionsequence: seq, questionoptionfile: null,
});

const style = (node: any) => RN.StyleSheet.flatten(node.props.style) ?? {};
const viewsIn = (r: any) => r.root.findAll((x: any) => x.type === RN.View);
/** The list's rows: the measured views that hold one tile each. */
const itemsIn = (r: any) =>
  viewsIn(r).filter(
    (x: any) => x.props.onLayout && x.findAll((c: any) => c.type === RN.View && c.props.testID?.startsWith('reorder-tile-')).length === 1,
  );

/** Lift the first tile drawn, measured 300 wide: the lifted copy's style. */
const lift = (r: any) => {
  act(() => itemsIn(r)[0].props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 90 } } }));
  act(() => starts[0]({ x: 0, y: 0, translationX: 0, translationY: 0 }));
  const lifted = viewsIn(r).map(style).filter((s: any) => s.minWidth === 300 || s.width === 300);
  assert.equal(lifted.length, 1, 'the lifted copy');
  return lifted[0];
};

const options = [word('a', 'សាលាបឋមសិក្សារបស់យើងមានសៀវភៅជាច្រើន', 1), word('b', 'ផ្លែឈើ', 2)];
const body = () => {
  starts.length = 0;
  const Body = require('../TextOrderingBody').default;
  return render(
    h(Body, {
      question: { questionid: 'q', questionobject: { questionoptions: options } },
      mode: 'practice', tries: 1, resetKey: 0, resultState: 'answering',
      disabled: false, marks: null, showAnswer: false, report: () => undefined, layout: null,
    }),
  );
};

check('a long word: its tile stays in the row, the word shrinks, and the lifted copy is no wider', () => {
  const r = body();
  assert.equal(itemsIn(r).length, 2);
  for (const item of itemsIn(r)) assert.equal(style(item).maxWidth, '100%', 'a row is never wider than the list');
  // The view round each word's tile content, inside the row with the grip.
  const wrappers = viewsIn(r).filter((x: any) => style(x).flexShrink === 1 && x.findAll((c: any) => c.props.label !== undefined).length > 0);
  assert.equal(wrappers.length, 2, 'each word may shrink');
  const lifted = lift(r);
  assert.equal(lifted.maxWidth, 302);
  assert.equal(lifted.width, 'max-content', 'on the web, its natural width inside those limits');
  r.unmount();
});

check('a picture card keeps its fixed width under the finger', () => {
  starts.length = 0;
  const ReorderableList = require('../../../../components/drag/ReorderableList').default;
  const r = render(
    h(ReorderableList, {
      items: [{ id: 'a', label: 'ផ្លែឈើ' }, { id: 'b', label: 'ឆ្មា' }],
      layout: 'grid', columns: 2, noun: 'picture',
      renderItem: () => null, onOrderChange: () => undefined,
    }),
  );
  const lifted = lift(r);
  assert.equal(lifted.width, 300);
  assert.equal(lifted.maxWidth, undefined);
  r.unmount();
});

check('on a phone the lifted word has its limits and no natural width', () => {
  state.os = 'android';
  // Loaded again, so the constant is read as a phone reads it.
  for (const k of Object.keys(require.cache)) if (/components\/drag\/|TextOrderingBody/.test(k)) delete require.cache[k];
  try {
    const r = body();
    const lifted = lift(r);
    assert.equal(lifted.minWidth, 300);
    assert.equal(lifted.maxWidth, 302);
    assert.equal(lifted.width, undefined);
    r.unmount();
  } finally {
    state.os = 'web';
  }
});

done();
