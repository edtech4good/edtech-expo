/**
 * The result screen's "where it belongs" line: a lesson quiz names the grade,
 * level and lesson; a module quiz stops at the level, whatever lesson is still
 * selected from earlier.
 *
 * Plain script run by `tsx` (package.json `test:modulequiz`). Exits non-zero
 * on the first failed check.
 */
import assert from 'node:assert/strict';
import { resultMetaLine } from '../resultMeta';
import { khmer } from '../../../transforms/__tests__/contentFixtures';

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

const parts = { gradeName: 'Grade One', levelName: 'Level A', lessonName: 'Counting' };

check('a lesson quiz or practice: grade, level and lesson', () => {
  assert.equal(resultMetaLine(parts, false), 'Grade One · Level A · Counting');
});

check('a module quiz: grade and level only, never the lesson still selected', () => {
  assert.equal(resultMetaLine(parts, true), 'Grade One · Level A');
});

check('missing parts are left out, in either kind', () => {
  assert.equal(resultMetaLine({ levelName: 'Level A', lessonName: 'Counting' }, false), 'Level A · Counting');
  assert.equal(resultMetaLine({ gradeName: null, levelName: 'Level A' }, true), 'Level A');
  assert.equal(resultMetaLine({}, true), '');
});

check('Khmer names are joined whole', () => {
  const km = { gradeName: khmer(30, 0x1780), levelName: khmer(40, 0x17a0), lessonName: khmer(35, 0x1790) };
  assert.equal(resultMetaLine(km, true), `${km.gradeName} · ${km.levelName}`);
  assert.equal(resultMetaLine(km, false), `${km.gradeName} · ${km.levelName} · ${km.lessonName}`);
});

console.log(`resultMeta: ${passed} checks passed`);
