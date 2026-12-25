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

const columnsAt = (kind: 'progress' | 'dashboard', widths: number[]) =>
  widths.map(w => kidsGrid(kind, w).columns);

check('progress: 1 column under 640, 2 from 640, 3 from 1040, then by card width above 1280', () => {
  assert.deepEqual(
    columnsAt('progress', [320, 360, 390, 639, 640, 1039, 1040, 1280, 1281, 1660, 1920]),
    [1, 1, 1, 1, 2, 2, 3, 3, 3, 4, 4],
  );
});
check('dashboard: 2 under 600, 3 from 600, 5 from 920, then by card width above 1280', () => {
  assert.deepEqual(
    columnsAt('dashboard', [320, 360, 599, 600, 919, 920, 1280, 1281, 1474, 1920]),
    [2, 2, 2, 3, 3, 5, 5, 5, 6, 7],
  );
});
check('progress: a single card takes the width; several are capped at 480', () => {
  assert.equal(kidsGrid('progress', 360).cardWidth, 328);
  assert.equal(kidsGrid('progress', 639).cardWidth, 607);
  assert.equal(kidsGrid('progress', 640).cardWidth, 296);
  assert.equal(kidsGrid('progress', 1039).cardWidth, 480);
});
check('dashboard: capped at 227 from 920, not below', () => {
  assert.equal(kidsGrid('dashboard', 360).cardWidth, 156);
  assert.equal(kidsGrid('dashboard', 919).cardWidth, 285);
  assert.equal(kidsGrid('dashboard', 920).cardWidth, 164);
  assert.equal(kidsGrid('dashboard', 1280).cardWidth, 227);
});

console.log(`\n${passed} checks passed`);
