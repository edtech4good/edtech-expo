/**
 * Dialogs: Android Back must close them, and an error dialog's alert glyph
 * must not be read (re-check leads 1 and 3).
 *
 * Every dialog is a `Modal`, and a `Modal` without `onRequestClose` ignores
 * Back. What Back does, per dialog (never a submit, delete or log out):
 *   - GenericModal, inform (Login errors): its one "OK" action (onConfirm).
 *   - GenericModal, prompt (Quiz "leave the quiz?"): "No" (onCancel), never "Yes".
 *   - Resume-video prompt: "No" (onClose): closes it, does not resume.
 *   - Practice and Quiz result popups: the popup's button (onPress), the
 *     same function, so Back never does more or less than the button.
 *
 * Renders the REAL dialogs (see a11yHarness.ts); the Modal is a host node that
 * keeps its props, so the test reads `onRequestClose` the way Android calls it.
 *
 * Plain script run by `tsx` (package.json `test:dialogs`). Exits non-zero on
 * the first failure.
 */
import { act, assert, check, done, extra, h, isHidden, render, state } from './a11yHarness';
import type { ReactTestRenderer } from './a11yHarness';

// The glyph font is not needed to see which props the icon was given.
extra['@expo/vector-icons'] = { __esModule: true, MaterialCommunityIcons: (p: any) => h('icon', p) };

// Every picture under its own name.
extra['@/assets'] = { __esModule: true, Images: new Proxy({}, { get: (_, name) => ({ uri: String(name) }) }) };

// Buttons and the message text, as plain hosts (their own styling is not under test here).
const button = (p: any) => h('button', { onClick: p.onPress }, p.children ?? p.label);
const text = (p: any) => h('span', null, p.children);
extra['./buttons/FilledButton'] = { __esModule: true, default: button };
extra['./buttons/OutlineButton'] = { __esModule: true, default: button };
extra['./ui/AppButton'] = { __esModule: true, default: button };
extra['./texts/H5'] = { __esModule: true, default: text };

const modalOf = (r: ReactTestRenderer) => r.root.findByType('modal' as any);

// ------------------------------------------------------------------ ScrimModal
check('ScrimModal hands onRequestClose to the Modal', () => {
  const ScrimModal = require('../ScrimModal').default;
  const onRequestClose = () => undefined;
  const r = render(h(ScrimModal, { visible: true, onRequestClose }, h('span', null, 'content')));
  assert.equal(modalOf(r).props.onRequestClose, onRequestClose);
});

// ------------------------------------------------------------------ GenericModal
const GenericModal = () => require('../../GenericModal').default;
for (const corporate of [true, false]) {
  const edition = corporate ? 'corporate' : 'kids';
  const open = (type: 'inform' | 'prompt') => {
    state.isCorporate = corporate;
    const calls: string[] = [];
    const ref: { current: any } = { current: null };
    const r = render(
      h(GenericModal(), {
        ref,
        type,
        onConfirm: () => calls.push('confirm'),
        onCancel: () => calls.push('cancel'),
      }),
    );
    act(() => ref.current.show('Something went wrong'));
    return { r, calls };
  };
  check(`${edition} inform dialog: Back runs OK (onConfirm) and nothing else`, () => {
    const { r, calls } = open('inform');
    modalOf(r).props.onRequestClose();
    assert.deepEqual(calls, ['confirm']);
  });
  check(`${edition} prompt dialog: Back runs No (onCancel), never Yes (onConfirm)`, () => {
    const { r, calls } = open('prompt');
    modalOf(r).props.onRequestClose();
    assert.deepEqual(calls, ['cancel']);
  });
  check(`${edition} dialog: the alert glyph is hidden from screen readers`, () => {
    const { r } = open('inform');
    const icon = r.root.findByType('icon' as any);
    assert.equal(icon.props.importantForAccessibility, 'no-hide-descendants');
    assert.equal(icon.props.accessibilityElementsHidden, true);
    assert.equal(icon.props['aria-hidden'], true);
  });
}

// ------------------------------------------------------------------ Resume prompt
check('Resume prompt: Back is "No" (onClose), it does not resume', () => {
  const ResumeVideoModal = require('../../../screens/Lesson/components/ResumeVideoModal').default;
  const calls: string[] = [];
  const r = render(
    h(ResumeVideoModal, {
      visible: true,
      header: 'A video',
      onClose: () => calls.push('close'),
      onResume: () => calls.push('resume'),
    }),
  );
  modalOf(r).props.onRequestClose();
  assert.deepEqual(calls, ['close']);
});

// ------------------------------------------------------------------ Result popups
check('Result popup: Back is the popup\'s own button function', () => {
  const ResultPopUpModal = require('../../../screens/Practice/Components/ResultPopUpModal').default;
  const calls: string[] = [];
  const onPress = () => calls.push('press');
  const r = render(h(ResultPopUpModal, { isVisible: true, isCorrect: false, onPress }));
  const popup = r.root.findAll(n => n.props.isCorrect === false && n.props.onPress !== undefined && typeof n.type !== 'string');
  assert.ok(popup.some(n => n.props.onPress === onPress), 'the popup button gets onPress');
  assert.equal(modalOf(r).props.onRequestClose, onPress);
  modalOf(r).props.onRequestClose();
  assert.deepEqual(calls, ['press']);
});
check('Result popup: kids see one picture for a right answer and another for having another go; corporate sees none', () => {
  const ResultPopUp = require('../../../screens/Practice/Components/ResultPopUp').default;
  const pictures = (isCorrect: boolean, corporate: boolean) => {
    state.isCorporate = corporate;
    const shown = render(h(ResultPopUp, { isCorrect })).root.findAll(n => n.type === 'img');
    assert.ok(shown.every(isHidden), 'the words beside it say the result');
    return shown.map(n => n.props.source.uri);
  };
  assert.deepEqual(pictures(true, false), ['WellDone']);
  assert.deepEqual(pictures(false, false), ['TryAgain']);
  assert.deepEqual([...pictures(true, true), ...pictures(false, true)], []);
});

done();
