/**
 * The corporate Home header's pure rules (A-14): which greeting the device's
 * local time picks, the avatar's initials, and that the three data-blocked
 * parts (bell, category chips, continue row) are off.
 *
 * Plain script run by `tsx` (package.json `test:homeheader`).
 */
import assert from 'node:assert/strict';
import {
  HOME_SHOW_BELL,
  HOME_SHOW_CATEGORY_CHIPS,
  HOME_SHOW_CONTINUE_LEARNING,
  greetingKeyAt,
  greetingKeyForHour,
  initialsOf,
} from '../homeHeader';

const MORNING = 'screen.subject.greeting';
const AFTERNOON = 'screen.subject.greetingAfternoon';
const EVENING = 'screen.subject.greetingEvening';

// Before 12:00 morning; 12:00 to 17:59 afternoon; 18:00 on evening.
const at = (h: number, m: number) => greetingKeyAt(new Date(2026, 10, 29, h, m));
assert.equal(at(0, 0), MORNING);
assert.equal(at(5, 30), MORNING);
assert.equal(at(11, 59), MORNING);
assert.equal(at(12, 0), AFTERNOON);
assert.equal(at(15, 0), AFTERNOON);
assert.equal(at(17, 59), AFTERNOON);
assert.equal(at(18, 0), EVENING);
assert.equal(at(23, 59), EVENING);
for (let hour = 0; hour < 24; hour++) {
  assert.equal(greetingKeyForHour(hour), at(hour, 0), `hour ${hour}`);
}

// Initials: first and last name, code-point safe, tolerant of a missing name.
assert.equal(initialsOf('Ann', 'Lee'), 'AL');
assert.equal(initialsOf('Ann', ''), 'A');
assert.equal(initialsOf(undefined, undefined), '');
assert.equal(initialsOf(null, 'Lee'), 'L');
assert.equal(initialsOf('សុខា', 'ចាន់'), 'សច');
// A character outside the BMP is one initial, not half of one.
assert.equal(initialsOf('𠮷', 'Lee'), '𠮷L');

// The parts with no data behind them are off.
assert.equal(HOME_SHOW_BELL, false);
assert.equal(HOME_SHOW_CATEGORY_CHIPS, false);
assert.equal(HOME_SHOW_CONTINUE_LEARNING, false);

console.log('homeHeader: all assertions passed');
