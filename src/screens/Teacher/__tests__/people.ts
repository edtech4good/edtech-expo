/** The name, initials and avatar tint of a learner. */
import assert from 'node:assert/strict';
import { check, main } from './support/checks';
import { AVATAR_TINTS, avatarTint, initials, shownName } from '../logic/people';

const who = (firstname: string, username = 'sample.u') => ({ firstname, username });

main(async () => {
  await check('the first name, with the username beside it', () => {
    assert.deepEqual(shownName(who('Testa', 'testa.k')), { name: 'Testa', username: 'testa.k' });
  });
  await check('no first name: the username, once', () => {
    assert.deepEqual(shownName(who('', 'mock.a')), { name: 'mock.a', username: null });
    assert.deepEqual(shownName(who('   ', 'mock.a')), { name: 'mock.a', username: null });
    assert.deepEqual(shownName(who('mock.a', 'mock.a')), { name: 'mock.a', username: null });
  });
  await check('a Latin name gives its first two letters in capitals', () => {
    assert.equal(initials(who('Testa')), 'TE');
    assert.equal(initials(who('élodie')), 'ÉL');
    assert.equal(initials(who('e\u0301lodie')), 'ÉL', 'decomposed letters');
    assert.equal(initials(who(' o.neil ')), 'ON');
    assert.equal(initials(who('Q')), 'Q');
  });
  await check('any other script gives its first letter only, without vowel signs', () => {
    assert.equal(initials(who('សុខា')), 'ស');
    assert.equal(initials(who('ម៉ាលី')), 'ម');
    assert.equal(initials(who('ក្រវាន់')), 'ក');
    assert.equal(initials(who('\u200Bដារា')), 'ដ');
  });
  await check('no first name: from the username', () => {
    assert.equal(initials(who('', 'mock.a')), 'MO');
    assert.equal(initials(who('', '2b.sample')), 'BS');
    assert.equal(initials(who('', '1234')), '12');
    assert.equal(initials(who('', '')), '');
  });
  await check('seven tints; an id keeps its own, and ids spread over them', () => {
    assert.equal(AVATAR_TINTS.length, 7);
    assert.equal(new Set(AVATAR_TINTS).size, 7);
    assert.equal(avatarTint('9f1c-AA'), avatarTint('9f1c-aa'));
    const used = new Set(Array.from({ length: 200 }, (_, i) => avatarTint(`student-${i}`)));
    assert.equal(used.size, 7);
  });
});
