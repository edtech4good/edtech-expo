/** The name, initials and avatar tint of a learner. */
import assert from 'node:assert/strict';
import { check, main } from './support/checks';
import { AVATAR_TINTS, avatarTint, initials, listNames, shownName } from '../logic/people';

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
  const list = (...people: Array<[string, string, string]>) =>
    listNames(people.map(([studentid, firstname, username]) => ({ studentid, firstname, username })));
  await check('a first name nobody else of the list has stands alone', () => {
    const names = list(['1', 'Testa', 'testa.k'], ['2', 'Sample', 'sample.u']);
    assert.deepEqual(names.get('1'), { name: 'Testa', username: null });
    assert.deepEqual(names.get('2'), { name: 'Sample', username: null });
    assert.equal(names.size, 2);
  });
  await check('a first name two share is followed by each username; the others are not', () => {
    const names = list(['1', 'Testa', 'testa.k'], ['2', 'Testa', 'testa.s'], ['3', 'Sample', 'sample.u']);
    assert.deepEqual(names.get('1'), { name: 'Testa', username: 'testa.k' });
    assert.deepEqual(names.get('2'), { name: 'Testa', username: 'testa.s' });
    assert.deepEqual(names.get('3'), { name: 'Sample', username: null });
  });
  await check('end spaces, capitals and Unicode form do not tell two first names apart', () => {
    const names = list(['1', ' \u00C9lo ', 'elo.k'], ['2', 'e\u0301lo', 'elo.s']);
    assert.equal(names.get('1')?.username, 'elo.k');
    assert.equal(names.get('2')?.username, 'elo.s');
  });
  await check('no first name, or a name that is the username: no second username', () => {
    const names = list(['1', '', 'mock.a'], ['2', '  ', 'mock.b'], ['3', 'mock.c', 'mock.c'], ['4', 'mock.c', 'mock.d']);
    assert.deepEqual(names.get('1'), { name: 'mock.a', username: null });
    assert.deepEqual(names.get('2'), { name: 'mock.b', username: null });
    assert.deepEqual(names.get('3'), { name: 'mock.c', username: null });
    assert.deepEqual(names.get('4'), { name: 'mock.c', username: 'mock.d' });
  });
  await check('one learner listed twice does not share a name with themselves', () => {
    const names = list(['1', 'Testa', 'testa.k'], ['1', 'Testa', 'testa.k']);
    assert.equal(names.get('1')?.username, null);
  });
});
