/**
 * The learner-app accessibility strings (A-3, A-14, A-15): every key exists in
 * en.json and km.json, and each value equals the wording the PM drafted for
 * the client's reviewer, byte for byte. The expected values are in
 * a11yStringsFixture.json (written from the build brief's table); nobody edits
 * Khmer wording here, so a changed value must fail this test.
 *
 * Plain script run by `tsx` (package.json `test:a11ystrings`).
 */
import assert from 'node:assert/strict';
import en from '../en.json';
import km from '../km.json';
import fixture from './a11yStringsFixture.json';

type Tree = { [k: string]: string | Tree };

function lookup(tree: Tree, key: string): string | undefined {
  let node: string | Tree | undefined = tree;
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || node === null) return undefined;
    node = node[part];
  }
  return typeof node === 'string' ? node : undefined;
}

const expected = fixture as Record<string, { en: string; km: string }>;
const keys = Object.keys(expected);
assert.equal(keys.length, 9, 'the fixture lists the 9 keys of the table');

for (const key of keys) {
  assert.equal(lookup(en as Tree, key), expected[key].en, `en.json ${key}`);
  assert.equal(lookup(km as Tree, key), expected[key].km, `km.json ${key}`);
  assert.match(expected[key].km, /[ក-៿]/, `${key} Khmer value is Khmer`);
}

console.log(`a11yStrings: ${keys.length} keys match in en.json and km.json`);
