/** Passed, not yet, not tried; percents; averages; shares of lessons. */
import assert from 'node:assert/strict';
import { check, main } from './support/checks';
import { texts } from './support/i18n';
import {
  averagePercent,
  lessonShare,
  lessonsText,
  percentText,
  resultPercent,
  resultState,
} from '../logic/results';

main(async () => {
  await check('the three states', () => {
    assert.equal(resultState({ passed: true }), 'passed');
    assert.equal(resultState({ passed: false }), 'notYet');
    assert.equal(resultState(undefined), 'notTried');
    assert.equal(resultState(null), 'notTried');
  });
  await check("a result's percent is rounded; one not passed never reads 80 or more", () => {
    const table: Array<[number, boolean, number]> = [
      [0, false, 0],
      [0.4, false, 0],
      [59.5, false, 60],
      [79.4, false, 79],
      [79.6, false, 79],
      [80, true, 80],
      [99.6, true, 100],
      [100, true, 100],
    ];
    for (const [best, passed, shown] of table) {
      assert.equal(resultPercent(best, passed), shown, String(best));
    }
  });
  await check('an average is rounded; null stays null', () => {
    assert.equal(averagePercent(61.49), 61);
    assert.equal(averagePercent(61.5), 62);
    assert.equal(averagePercent(79.6), 80);
    assert.equal(averagePercent(0), 0);
    assert.equal(averagePercent(null), null);
  });
  await check('a share of lessons: never 100 with one missing, never 0 with one done', () => {
    const table: Array<[number, number, number]> = [
      [0, 1000, 0],
      [4, 1000, 1],
      [595, 1000, 60],
      [794, 1000, 79],
      [796, 1000, 80],
      [996, 1000, 99],
      [12, 12, 100],
    ];
    for (const [done, total, percent] of table) {
      assert.equal(lessonShare(done, total).percent, percent, `${done}/${total}`);
    }
    assert.equal(lessonShare(6, 12).progress, 0.5);
    assert.equal(lessonShare(13, 12).progress, 1);
    assert.equal(lessonShare(13, 12).percent, 100);
  });
  await check('nothing to do: a dash and an empty bar', () => {
    assert.deepEqual(lessonShare(0, 0), { percent: null, progress: 0 });
    assert.equal(percentText(null), '–');
    assert.equal(percentText(0), '0%');
    assert.equal(percentText(42), '42%');
  });
  await check('"6 of 12 lessons" in both languages', () => {
    assert.equal(lessonsText(6, 12, texts('en')), '6 of 12 lessons');
    const khmer = lessonsText(6, 12, texts('km'));
    assert.ok(khmer.includes('6') && khmer.includes('12') && /[\u1780-\u17FF]/.test(khmer));
  });
});
