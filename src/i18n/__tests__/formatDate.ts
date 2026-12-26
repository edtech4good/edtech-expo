/**
 * Dates and times in English and Khmer (src/i18n/formatDate.ts): all twelve
 * months in both languages, one-digit days, 24-hour clock with two digits, an
 * invalid date, a language other than km reading as English, and the Khmer
 * result when the browser has no Khmer date data (Intl replaced by a function
 * that throws). The Khmer month names are copied from the brief, byte for byte.
 *
 * Plain script run by `tsx` (package.json `test:dates`). Exits non-zero on the
 * first failed check.
 */
import assert from 'node:assert/strict';
import { formatDay, formatDayTime } from '../formatDate';

const EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const KM = 'មករា កុម្ភៈ មីនា មេសា ឧសភា មិថុនា កក្កដា សីហា កញ្ញា តុលា វិច្ឆិកា ធ្នូ'.split(' ');

function check(name: string, fn: () => void): void {
  try {
    fn();
    console.log(`ok   ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
}

function runCases(): void {
  check('all twelve months read in English (3-letter, Sep not Sept)', () => {
    EN.forEach((month, i) => {
      assert.equal(
        formatDay(new Date(2026, i, 12, 9, 5), 'en'),
        `12 ${month} 2026`,
        `English month ${i + 1} should read "${month}": check EN_MONTHS in src/i18n/formatDate.ts`,
      );
    });
  });

  check('all twelve months read in Khmer, in the order of the brief', () => {
    assert.equal(KM.length, 12, 'the Khmer month list must have 12 names, one per word: check KM_MONTHS in formatDate.ts');
    KM.forEach((month, i) => {
      assert.equal(
        formatDay(new Date(2026, i, 12, 9, 5), 'km'),
        `12 ${month} 2026`,
        `Khmer month ${i + 1} should read "${month}": check KM_MONTHS in src/i18n/formatDate.ts against the brief`,
      );
    });
  });

  check('a one-digit day has no leading zero (both languages)', () => {
    assert.equal(formatDay(new Date(2026, 9, 3), 'en'), '3 Oct 2026', 'English day 3 must read "3 Oct 2026", without a leading zero');
    assert.equal(formatDay(new Date(2026, 9, 3), 'km'), '3 តុលា 2026', 'Khmer day 3 must read "3 តុលា 2026", without a leading zero');
  });

  check('the time is 24-hour with two digits: 09:05 and 00:00 (both languages)', () => {
    assert.equal(formatDayTime(new Date(2026, 10, 12, 9, 5), 'en'), '12 Nov 2026, 09:05', 'English 09:05 must keep its leading zero and the 24-hour clock');
    assert.equal(formatDayTime(new Date(2026, 10, 12, 0, 0), 'en'), '12 Nov 2026, 00:00', 'English midnight must read 00:00, not 12:00 AM');
    assert.equal(formatDayTime(new Date(2026, 10, 12, 9, 5), 'km'), '12 វិច្ឆិកា 2026, 09:05', 'Khmer 09:05 must keep its leading zero and the 24-hour clock');
    assert.equal(formatDayTime(new Date(2026, 10, 12, 0, 0), 'km'), '12 វិច្ឆិកា 2026, 00:00', 'Khmer midnight must read 00:00');
  });

  check('an afternoon time reads 14:05 and 23:30 (not 2:05 PM)', () => {
    assert.equal(formatDayTime(new Date(2026, 10, 12, 14, 5), 'en'), '12 Nov 2026, 14:05', 'English 14:05 must stay on the 24-hour clock');
    assert.equal(formatDayTime(new Date(2026, 10, 12, 23, 30), 'km'), '12 វិច្ឆិកា 2026, 23:30', 'Khmer 23:30 must stay on the 24-hour clock');
  });

  check('an invalid date gives the empty string from both functions', () => {
    assert.equal(formatDay(new Date('garbage'), 'en'), '', 'an invalid date must give "" from formatDay');
    assert.equal(formatDay(new Date('garbage'), 'km'), '', 'an invalid date must give "" from formatDay in Khmer');
    assert.equal(formatDayTime(new Date('garbage'), 'en'), '', 'an invalid date must give "" from formatDayTime');
    assert.equal(formatDayTime(new Date(NaN), 'km'), '', 'a NaN date must give "" from formatDayTime in Khmer');
  });

  check('a language other than km reads as English (fr, en-GB, empty)', () => {
    assert.equal(formatDay(new Date(2026, 10, 12), 'fr'), '12 Nov 2026', 'a language other than km must read as English');
    assert.equal(formatDay(new Date(2026, 10, 12), 'en-GB'), '12 Nov 2026', 'en-GB must read as English');
    assert.equal(formatDay(new Date(2026, 10, 12), ''), '12 Nov 2026', 'an empty language must read as English');
  });
}

runCases();

// The same Khmer cases with no Intl at all, as on a browser with no Khmer date data.
const realIntlDateTimeFormat = Intl.DateTimeFormat;
const noIntl = function (): never {
  throw new Error('Intl.DateTimeFormat is not available in this test');
};
Object.defineProperty(Intl, 'DateTimeFormat', { value: noIntl, configurable: true, writable: true });
try {
  check('with Intl.DateTimeFormat replaced by a throwing function, the cases still pass', () => {
    runCases();
  });
} finally {
  Object.defineProperty(Intl, 'DateTimeFormat', { value: realIntlDateTimeFormat, configurable: true, writable: true });
}

console.log('formatDate: all date cases pass in English and Khmer, with and without Intl');
