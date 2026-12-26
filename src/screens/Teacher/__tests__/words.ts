/**
 * Last active, the reasons, "As of" and the saved note: around midnight in two
 * time zones, at the edges of 30 days, with clocks that are wrong, in both
 * languages with the app's own texts.
 */
import assert from 'node:assert/strict';
import { check, main } from './support/checks';
import { texts } from './support/i18n';
import { inactive, notStarted, stuck } from './support/learners';
import {
  asOfText,
  dateTimeText,
  dayText,
  daysSince,
  lastActiveSentence,
  lastActiveWord,
  reasonText,
  savedText,
} from '../logic/words';

const en = texts('en');
const km = texts('km');
const at = (iso: string) => new Date(iso);
const zone = (tz: string) => {
  process.env.TZ = tz;
};
const DAY = 86_400_000;

main(async () => {
  await check('calendar days in Asia/Phnom_Penh: a minute before and after midnight', () => {
    zone('Asia/Phnom_Penh');
    assert.equal(at('2026-12-26T03:00:00Z').getHours(), 10, 'the zone took effect');
    const now = at('2026-12-25T17:01:00Z'); // 26 Dec 00:01 there
    assert.equal(daysSince('2026-12-25T16:59:00Z', now), 1); // 25 Dec 23:59
    assert.equal(daysSince('2026-12-25T17:00:00Z', now), 0);
    assert.equal(lastActiveWord('2026-12-25T16:59:00Z', now, en, 'en'), 'yesterday');
  });

  await check('the same moments in UTC are one day', () => {
    zone('UTC');
    assert.equal(at('2026-12-26T03:00:00Z').getHours(), 3);
    const now = at('2026-12-25T17:01:00Z');
    assert.equal(daysSince('2026-12-25T16:59:00Z', now), 0);
    assert.equal(daysSince('2026-12-24T23:59:00Z', now), 1);
    assert.equal(lastActiveWord('2026-12-25T00:00:00Z', now, en, 'en'), 'today');
  });

  await check('1, 2, 30 and 31 days', () => {
    zone('UTC');
    const now = at('2026-12-31T12:00:00Z');
    const ago = (days: number) => new Date(now.getTime() - days * DAY).toISOString();
    assert.equal(lastActiveWord(ago(1), now, en, 'en'), 'yesterday');
    assert.equal(lastActiveWord(ago(2), now, en, 'en'), '2 days ago');
    assert.equal(lastActiveWord(ago(30), now, en, 'en'), '30 days ago');
    assert.equal(lastActiveWord(ago(31), now, en, 'en'), '30 Nov');
    assert.equal(lastActiveWord(ago(365), now, en, 'en'), '31 Dec 2025');
    assert.equal(lastActiveWord(ago(1), now, km, 'km'), 'ម្សិលមិញ');
    assert.equal(lastActiveWord(ago(2), now, km, 'km'), '2 ថ្ងៃមុន');
    assert.ok(!/[A-Za-z]/.test(lastActiveWord(ago(31), now, km, 'km')), 'a Khmer date');
  });

  await check('never, and a moment in the future is today', () => {
    zone('UTC');
    const now = at('2026-12-26T12:00:00Z');
    assert.equal(lastActiveWord(null, now, en, 'en'), 'never');
    assert.equal(lastActiveSentence(null, now, en, 'en'), 'never active');
    assert.equal(lastActiveSentence(null, now, km, 'km'), 'មិនទាន់មានសកម្មភាព');
    assert.equal(lastActiveWord('2027-01-05T00:00:00Z', now, en, 'en'), 'today');
    assert.equal(lastActiveSentence('2026-12-17T12:00:00Z', now, en, 'en'), 'last active 9 days ago');
    assert.equal(lastActiveSentence('2026-12-26T01:00:00Z', now, km, 'km'), 'សកម្មចុងក្រោយ ថ្ងៃនេះ');
  });

  await check('"Nothing for n days" counts from last active, not the server\'s days', () => {
    zone('UTC');
    const now = at('2026-12-26T01:00:00Z');
    const last = '2026-12-17T23:00:00Z';
    assert.equal(reasonText(inactive(8), last, now, en), 'Nothing for 9 days');
    assert.equal(lastActiveWord(last, now, en, 'en'), '9 days ago');
    assert.ok(reasonText(inactive(8), last, now, km).includes('9'));
  });

  await check('the stuck reasons name the lesson or the module quiz, and never read as passed', () => {
    const lesson = stuck(3);
    assert.equal(reasonText(lesson, null, new Date(), en), 'Tried the Lesson 7 quiz 3 times, best 60%');
    const module = { ...lesson, lesson: null, best: 79.6 } as typeof lesson;
    assert.equal(reasonText(module, null, new Date(), en), 'Tried the module quiz 3 times, best 79%');
    assert.equal(reasonText(notStarted, null, new Date(), en), 'Has not started');
    assert.equal(reasonText(notStarted, null, new Date(), km), 'មិនទាន់ចាប់ផ្ដើម');
    assert.ok(reasonText(lesson, null, new Date(), km).includes('មេរៀនទី 7'));
  });

  await check('plurals of one and two, in both languages', () => {
    assert.equal(en('teacher.countLearners', { count: 1 }), '1 learner');
    assert.equal(en('teacher.countLearners', { count: 2 }), '2 learners');
    assert.equal(en('teacher.tries', { count: 1 }), '1 try');
    assert.equal(en('teacher.tries', { count: 2 }), '2 tries');
    assert.equal(km('teacher.countLearners', { count: 1 }), 'សិស្ស 1 នាក់');
    assert.equal(km('teacher.countLearners', { count: 2 }), 'សិស្ស 2 នាក់');
    assert.equal(km('teacher.tries', { count: 2 }), 'បានធ្វើ 2 ដង');
  });

  await check('"As of": today with the time, another day with the date, in the device\'s zone', () => {
    zone('Asia/Phnom_Penh');
    const asof = '2026-12-26T03:42:00.000Z';
    assert.equal(asOfText(asof, at(asof), en, 'en'), 'As of today, 10:42');
    assert.equal(asOfText(asof, at('2026-12-26T16:59:00Z'), en, 'en'), 'As of today, 10:42');
    assert.equal(asOfText(asof, at('2026-12-26T17:00:00Z'), en, 'en'), 'As of 26 Dec, 10:42');
    assert.equal(asOfText(asof, at('2026-12-31T17:00:00Z'), en, 'en'), 'As of 26 Dec 2026, 10:42');
    assert.equal(asOfText(asof, at(asof), km, 'km'), 'គិតត្រឹមថ្ងៃនេះ ម៉ោង 10:42');
    const other = asOfText(asof, at('2027-01-01T00:00:00Z'), km, 'km');
    assert.ok(other.startsWith('គិតត្រឹមថ្ងៃទី ') && other.endsWith(', 10:42'), other);
    zone('UTC');
    assert.equal(asOfText(asof, at(asof), en, 'en'), 'As of today, 03:42');
    assert.equal(asOfText('', new Date(), en, 'en'), '');
  });

  await check('a date of this year goes without its year, in both languages', () => {
    zone('UTC');
    const now = at('2026-12-26T12:00:00Z');
    assert.equal(dayText('2026-12-21T08:00:00Z', now, 'en'), '21 Dec');
    assert.equal(dayText('2026-12-21T08:00:00Z', now, 'km'), '21 ធ្នូ');
    assert.equal(dayText('2025-12-21T08:00:00Z', now, 'en'), '21 Dec 2025');
    assert.equal(dayText('2025-12-21T08:00:00Z', now, 'km'), '21 ធ្នូ 2025');
    assert.equal(dayText('not a time', now, 'en'), '');
  });

  await check('31 December seen on 1 January has its year, by the calendar of the device', () => {
    const moment = '2026-12-31T16:00:00Z';
    const after = '2026-12-31T18:00:00Z';
    zone('Asia/Phnom_Penh'); // 31 Dec 23:00, then 1 Jan 01:00
    assert.equal(dayText(moment, at(after), 'en'), '31 Dec 2026');
    assert.equal(dayText(after, at(after), 'en'), '1 Jan');
    zone('UTC'); // both on 31 Dec
    assert.equal(dayText(moment, at(after), 'en'), '31 Dec');
  });

  await check('the saved note has the date and the time of the answer', () => {
    zone('UTC');
    const asof = '2026-12-20T09:05:00.000Z';
    const now = at('2026-12-26T12:00:00Z');
    assert.equal(savedText(asof, now, en, 'en'), 'Showing what was saved on 20 Dec, 09:05');
    assert.equal(
      savedText(asof, at('2027-01-02T00:00:00Z'), en, 'en'),
      'Showing what was saved on 20 Dec 2026, 09:05',
    );
    assert.ok(savedText(asof, now, km, 'km').endsWith('20 ធ្នូ, 09:05'));
    assert.equal(savedText('', now, en, 'en'), '');
    assert.equal(dateTimeText(new Date(asof), now, 'en'), '20 Dec, 09:05');
  });
});
