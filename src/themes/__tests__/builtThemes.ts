/**
 * The themes the app actually uses (Themes.ts), not only the token files: each
 * design is given its own progressBar, button and kitScale.
 *
 * Plain script run by `tsx` (package.json `test:themes`).
 */
import Module from 'node:module';
import assert from 'node:assert/strict';
import kids from '../tokens/kids';
import corporate from '../tokens/corporate';

// The shared metrics read the screen size.
const anyModule = Module as any;
const load = anyModule._load;
anyModule._load = function (request: string, ...rest: unknown[]) {
  if (request === 'react-native')
    return { Dimensions: { get: () => ({ width: 390, height: 844 }) }, Platform: { OS: 'web' } };
  return load.call(this, request, ...rest);
};

const { themes } = require('../Themes');

for (const [name, tokens] of [['kids', kids], ['corporate', corporate]] as const) {
  for (const group of ['progressBar', 'button', 'kitScale'] as const) {
    assert.deepEqual(themes[name][group], tokens[group], `${name} theme: ${group}`);
    console.log(`ok  ${name} theme has its own ${group}`);
  }
}
// The check above means something only while the two designs differ.
for (const group of ['progressBar', 'button', 'kitScale'] as const) {
  assert.notDeepEqual(kids[group], corporate[group], group);
}
console.log('\nbuilt themes checked');
