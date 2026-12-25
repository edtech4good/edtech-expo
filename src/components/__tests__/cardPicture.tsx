/**
 * The picture on a kids card: the app's own at once, and the school's in its
 * place when that has loaded.
 *
 * Renders the REAL CardPicture over react-native-web (see
 * src/components/ui/__tests__/a11yHarness.ts). The uploaded picture is a
 * stand-in that notes when it is asked for and loads when the test says so.
 *
 * Plain script run by `tsx` (package.json `test:kidspictures`). Exits non-zero
 * on the first failure.
 */
import React from 'react';
import { act, assert, check, done, extra, h, isHidden, render, RN, THEME } from '../ui/__tests__/a11yHarness';
import type { ReactTestRenderer } from '../ui/__tests__/a11yHarness';
import kidsTokens from '../../themes/tokens/kids';

Object.assign(THEME, kidsTokens);

/** Every address asked for, in order: once per picture put on the page. */
let asked: string[] = [];
const Uploaded = (p: any) => {
  React.useEffect(() => {
    asked.push(p.source.uri);
  }, []);
  return h('uploaded', p);
};
extra['expo-image'] = { __esModule: true, Image: Uploaded };

const CardPicture = require('../CardPicture').default;
const OWN = { uri: 'own' };
const FIRST = 'https://media.test/level-1.jpg';
const SECOND = 'https://media.test/level-2.jpg';

const card = (props: object = {}) => h(CardPicture, { picture: OWN, width: 110, height: 110, ...props });
const style = (n: any): Record<string, any> => RN.StyleSheet.flatten(n.props.style) ?? {};
const own = (r: ReactTestRenderer) => r.root.findAll(n => n.type === 'img');
const uploaded = (r: ReactTestRenderer) => r.root.findAll(n => (n.type as string) === 'uploaded');
/** The views from the outside in: the picture's room, then the uploaded picture's frame. */
const views = (r: ReactTestRenderer) => r.root.findAll(n => n.type === RN.View);
/** What a child sees. */
const seen = (r: ReactTestRenderer) => [
  ...own(r).map(n => n.props.source.uri),
  ...(uploaded(r).length && style(views(r)[1]).opacity === 1 ? uploaded(r).map(n => n.props.source.uri) : []),
];
const loads = (r: ReactTestRenderer) => act(() => uploaded(r)[0].props.onLoad());
const show = (props?: object) => {
  asked = [];
  return render(card(props));
};

check('at first: the app\'s own picture is seen, and the uploaded one is asked for unseen', () => {
  const r = show({ uploaded: FIRST });
  assert.deepEqual(seen(r), ['own']);
  assert.equal(style(views(r)[1]).opacity, 0);
  assert.deepEqual(asked, [FIRST]);
});

check('loaded: it takes the place of the app\'s own, fills the same room and has rounded corners', () => {
  const r = show({ uploaded: FIRST });
  const before = style(views(r)[0]);
  assert.deepEqual([before.width, before.height], [110, 110]);
  loads(r);
  assert.deepEqual(seen(r), [FIRST]);
  assert.deepEqual(style(views(r)[0]), before, 'the room stays as it was');
  const frame = style(views(r)[1]);
  assert.deepEqual([frame.position, frame.top, frame.right, frame.bottom, frame.left], ['absolute', 0, 0, 0, 0]);
  assert.deepEqual([frame.borderRadius, frame.overflow], [kidsTokens.radii.imageWell, 'hidden']);
  assert.ok(frame.borderRadius > 0);
  const [picture] = uploaded(r);
  assert.equal(picture.props.contentFit, 'cover');
  assert.deepEqual([style(picture).width, style(picture).height], ['100%', '100%']);
});

check('nothing uploaded: the app\'s own picture, and nothing is asked for', () => {
  for (const none of [undefined, null, '']) {
    const r = show({ uploaded: none });
    assert.deepEqual(seen(r), ['own']);
    assert.deepEqual(asked, []);
  }
});

check('one that fails, or is slow: the app\'s own picture stays', () => {
  const r = show({ uploaded: FIRST });
  act(() => {
    uploaded(r)[0].props.onError?.({ error: '404' });
    uploaded(r)[0].props.onLoadEnd?.();
  });
  assert.deepEqual(seen(r), ['own']);
  act(() => r.update(card({ uploaded: FIRST })));
  assert.deepEqual(seen(r), ['own'], 'also when the card is drawn again');
});

check('a card given to another item starts with the app\'s own picture, never with the one before', () => {
  const r = show({ uploaded: FIRST });
  const late = uploaded(r)[0].props.onLoad;
  loads(r);
  act(() => r.update(card({ uploaded: SECOND })));
  assert.deepEqual(seen(r), ['own']);
  assert.deepEqual(asked, [FIRST, SECOND]);
  act(() => late());
  assert.deepEqual(seen(r), ['own'], 'the first one loading says nothing about the second');
  act(() => r.update(card({ uploaded: FIRST })));
  assert.deepEqual(seen(r), ['own'], 'back at the first item, whose picture is on its way again');
  assert.deepEqual(asked, [FIRST, SECOND, FIRST]);
  loads(r);
  assert.deepEqual(seen(r), [FIRST]);
  act(() => r.update(card()));
  assert.deepEqual(seen(r), ['own'], 'an item with none');
});

check('the picture is asked for once, however often the card is drawn', () => {
  const r = show({ uploaded: FIRST });
  for (let i = 0; i < 3; i += 1) act(() => r.update(card({ uploaded: FIRST })));
  loads(r);
  for (let i = 0; i < 3; i += 1) act(() => r.update(card({ uploaded: FIRST })));
  assert.deepEqual(asked, [FIRST]);
  assert.deepEqual(seen(r), [FIRST]);
});

check('a wide one has the whole width of the card, and the app\'s own keeps its size in the middle', () => {
  const r = show({ uploaded: FIRST, width: 108, height: 182, wide: true });
  const room = style(views(r)[0]);
  assert.deepEqual([room.width, room.height, room.alignItems], ['100%', 182, 'center']);
  assert.deepEqual([style(own(r)[0]).width, style(own(r)[0]).height], [108, 182]);
});

check('both are decoration for a screen reader', () => {
  const r = show({ uploaded: FIRST });
  assert.ok([...own(r), ...uploaded(r)].every(isHidden));
  loads(r);
  assert.ok(uploaded(r).every(isHidden));
});

done();
