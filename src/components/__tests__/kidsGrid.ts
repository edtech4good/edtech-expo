/**
 * The kids card grid (src/components/kidsGrid.ts) at every window width: the
 * row never exceeds the window, and the column counts change at the stated
 * widths.
 *
 * Plain script run by `tsx` (package.json `test:kidsfoundations`).
 */
import assert from 'node:assert/strict';
import { kidsGrid } from '../kidsGrid';

const GAP = 16;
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

for (const kind of ['progress', 'dashboard'] as const) {
  check(`${kind}: the row fits the window at every width from 320 to 1920`, () => {
    for (let width = 320; width <= 1920; width += 1) {
      const { columns, cardWidth } = kidsGrid(kind, width, GAP);
      assert.ok(Number.isInteger(columns) && columns >= 1, `${width}: ${columns} columns`);
      assert.ok(Number.isInteger(cardWidth) && cardWidth > 0, `${width}: card ${cardWidth}`);
      const row = columns * cardWidth + GAP * (columns + 1);
      assert.ok(row <= width, `${width}: a row of ${columns} x ${cardWidth} needs ${row}`);
    }
  });
}

const everyWidth = (from: number, fn: (width: number) => void) => {
  for (let width = from; width <= 1920; width += 1) fn(width);
};

check('progress: no card is narrower than 328 from 360, and a row fills the window', () => {
  everyWidth(360, width => {
    const { columns, cardWidth } = kidsGrid('progress', width, GAP);
    assert.ok(cardWidth >= 328, `${width}: card ${cardWidth}`);
    const left = width - (columns * cardWidth + GAP * (columns + 1));
    assert.ok(left < columns, `${width}: ${left} left over`);
  });
});
check('dashboard: no card is narrower than 215 from 768', () => {
  everyWidth(768, width => {
    const { cardWidth } = kidsGrid('dashboard', width, GAP);
    assert.ok(cardWidth >= 215, `${width}: card ${cardWidth}`);
  });
});

const columnsAt = (kind: 'progress' | 'dashboard', widths: number[]) =>
  widths.map(w => kidsGrid(kind, w).columns);

check('progress: 1 column under 720, 2 from 720, 3 from 1200, then by card width above 1280', () => {
  assert.deepEqual(
    columnsAt('progress', [320, 360, 640, 719, 720, 1040, 1199, 1200, 1280, 1281, 1660, 1920]),
    [1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4],
  );
});
check('dashboard: 2 under 600, 3 from 600, then as many 215-wide as fit, 5 at most up to 1280', () => {
  assert.deepEqual(
    columnsAt('dashboard', [320, 360, 599, 600, 767, 768, 920, 939, 940, 1170, 1171, 1280, 1281, 1474, 1920]),
    [2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 5, 5, 5, 6, 7],
  );
  everyWidth(320, width => {
    if (width <= 1280) assert.ok(kidsGrid('dashboard', width).columns <= 5, `${width}`);
  });
});
check('dashboard: five cards of 227 at 1440', () => {
  assert.deepEqual(kidsGrid('dashboard', 1440), { columns: 5, cardWidth: 227 });
});
check('progress: the cards share the window, with no cap', () => {
  assert.equal(kidsGrid('progress', 360).cardWidth, 328);
  assert.equal(kidsGrid('progress', 719).cardWidth, 687);
  assert.equal(kidsGrid('progress', 720).cardWidth, 336);
  assert.equal(kidsGrid('progress', 1199).cardWidth, 575);
  assert.equal(kidsGrid('progress', 1200).cardWidth, 378);
});
check('dashboard: capped at 227 above 1170, not below', () => {
  assert.equal(kidsGrid('dashboard', 360).cardWidth, 156);
  assert.equal(kidsGrid('dashboard', 767).cardWidth, 234);
  assert.equal(kidsGrid('dashboard', 939).cardWidth, 291);
  assert.equal(kidsGrid('dashboard', 1170).cardWidth, 272);
  assert.equal(kidsGrid('dashboard', 1171).cardWidth, 215);
  assert.equal(kidsGrid('dashboard', 1280).cardWidth, 227);
});

console.log(`\n${passed} checks passed`);
