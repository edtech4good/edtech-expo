/**
 * The pictures on the kids module and lesson cards (constants/CardColor.ts):
 * the two lists, the files behind them, and that the pictures they replaced
 * are gone from the source.
 *
 * The real lists and the real asset index, with every image import answered by
 * the path of its file.
 *
 * Plain script run by `tsx` (package.json `test:kidspictures`). Exits non-zero
 * on the first failure.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import Module from 'node:module';
import path from 'node:path';
import { kidsGrid } from '../../components/kidsGrid';
import kidsTokens from '../../themes/tokens/kids';

const anyModule = Module as any;
const load = anyModule._load;
anyModule._load = function (request: string, parent: { filename: string }, ...rest: unknown[]) {
  if (/\.(png|jpg|svg)$/.test(request))
    return { __esModule: true, default: path.resolve(path.dirname(parent.filename), request) };
  if (request === '@/themes') return { __esModule: true, Colors: kidsTokens.colors };
  return load.call(this, request, parent, ...rest);
};

const cards = require('../CardColor');
const modules: string[] = cards.ModulePictures;
const lessons: string[] = cards.LessonPictures;
const tints: unknown[] = cards.ProgressCardColors;

const SRC = path.resolve(__dirname, '../..');
const ROOT = path.dirname(SRC);
const LEARNING = path.join(SRC, 'assets/images/learning');
const MAX_BYTES = 40 * 1024;
const SIZE = 440;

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
const name = (file: string) => path.basename(file);
const hash = (file: string) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

check('six module pictures and eight lesson pictures, each a file of the learning folder', () => {
  assert.equal(modules.length, 6);
  assert.equal(lessons.length, 8);
  for (const file of [...modules, ...lessons]) {
    assert.equal(typeof file, 'string', 'every entry is an exported picture');
    assert.equal(path.dirname(file), LEARNING, name(file));
    assert.ok(fs.existsSync(file), name(file));
  }
  assert.ok(modules.every(f => name(f).startsWith('module_')), 'the module list holds module pictures');
  assert.ok(lessons.every(f => name(f).startsWith('lesson_')), 'the lesson list holds lesson pictures');
});

check('no picture twice in a list, and none in both: by file and by content', () => {
  for (const list of [modules, lessons]) assert.equal(new Set(list).size, list.length);
  assert.deepEqual(modules.filter(f => lessons.includes(f)), []);
  const all = [...modules, ...lessons].map(hash);
  assert.equal(new Set(all).size, all.length, 'two files hold the same picture');
});

// The colour of the animal on each picture, as seen from across a room.
const ANIMAL_COLOUR: Record<string, string> = {
  module_tiger: 'orange',
  module_rabbit: 'tan',
  module_elephant: 'grey',
  module_dog: 'brown',
  module_lion: 'gold',
  module_bear: 'black',
  lesson_book: 'tan', // rabbit
  lesson_pencil: 'grey', // mouse
  lesson_beads: 'brown', // monkey
  lesson_globe: 'black', // bear
  lesson_blocks: 'gold', // lion
  lesson_paint: 'grey', // elephant
  lesson_leaf: 'brown', // dog
  lesson_slate: 'black', // kouprey
};
check('cards next to each other never have animals of one colour, at every window width to 1280', () => {
  // Beside each other: one place apart. Above each other: a whole row apart.
  const apart = new Set<number>([1]);
  for (let width = 320; width <= 1280; width += 1) apart.add(kidsGrid('progress', width).columns);
  assert.deepEqual([...apart].sort(), [1, 2, 3]);
  for (const list of [modules, lessons]) {
    const names = list.map(f => path.basename(f, '.png'));
    names.forEach((one, i) => {
      assert.ok(ANIMAL_COLOUR[one], `${one}: say which colour its animal is`);
      for (const n of apart) {
        const other = names[(i + n) % names.length];
        assert.notEqual(ANIMAL_COLOUR[one], ANIMAL_COLOUR[other], `${one} and ${other}, ${n} apart`);
      }
    });
  }
});

check(`every picture is a ${SIZE} x ${SIZE} PNG of at most 40 KB`, () => {
  const files = fs.readdirSync(LEARNING).filter(f => f.endsWith('.png'));
  assert.ok(files.length >= modules.length + lessons.length);
  for (const f of files) {
    const bytes = fs.readFileSync(path.join(LEARNING, f));
    assert.equal(bytes.subarray(1, 4).toString('latin1'), 'PNG', f);
    assert.equal(bytes.readUInt32BE(16), SIZE, `${f}: width`);
    assert.equal(bytes.readUInt32BE(20), SIZE, `${f}: height`);
    assert.ok(bytes.length <= MAX_BYTES, `${f}: ${bytes.length} bytes`);
  }
});

// Drawn by the app itself (`Drawings`), so there is no exported file.
const drawings: Record<string, string> = require('../../assets').Drawings;

check('every picture has its drawing, and every drawing its picture, unless the app draws it itself', () => {
  const names = (dir: string, ext: string) =>
    fs.readdirSync(dir).filter(f => f.endsWith(ext)).map(f => path.basename(f, ext));
  const drawn = Object.values(drawings).map(f => path.basename(f, '.svg'));
  assert.deepEqual(drawn, ['needs_connection']);
  assert.deepEqual(names(path.join(LEARNING, 'svg'), '.svg').sort(), [...names(LEARNING, '.png'), ...drawn].sort());
});

check('a drawing of the app is plain shapes: nothing in it refers to another part', () => {
  // The build shortens every id to "a", "b", ...: two drawings on one page
  // would then use each other's masks, gradients and clip paths.
  for (const f of Object.values(drawings)) {
    const svg = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(svg, /url\(|<(mask|clipPath|use|defs|symbol|filter|linearGradient|radialGradient|pattern)\b/, name(f));
  }
});

check('the drawings are square, with no text, font, embedded image or outside link', () => {
  const dir = path.join(LEARNING, 'svg');
  for (const f of fs.readdirSync(dir)) {
    const svg = fs.readFileSync(path.join(dir, f), 'utf8');
    assert.match(svg, /^<svg [^>]*viewBox="0 0 512 512"/, f);
    assert.doesNotMatch(svg, /<(text|image|style|script|foreignObject)\b|font-family|data:|href=/i, f);
    // The only address in a drawing is the SVG namespace.
    assert.deepEqual(svg.match(/https?:[^"]*/g), ['http://www.w3.org/2000/svg'], f);
  }
});

check('six tints, and a tint does not bring a picture of its own', () => {
  assert.equal(tints.length, kidsTokens.colors.cards.length);
  for (const tint of tints) assert.deepEqual(Object.keys(tint as object).sort(), ['background', 'primary']);
});

check('no source file or file name speaks of the houses, the bank notes or the old apple picture', () => {
  // Whole words and the old names, so that "housekeeping" is fine.
  const old = /\bhouses?\b|house_\d|House(One|Two|Three|Four|Five|Six)|\w+Riel\b|images\/currencies|apple_?exerci?se/i;
  const self = path.join(SRC, 'constants/__tests__/cardPictures.ts');
  let seen = 0;
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      const shown = path.relative(ROOT, file);
      assert.doesNotMatch(shown, old, shown);
      if (entry.isDirectory()) walk(file);
      else if (/\.(tsx?|jsx?|mjs|json|md)$/.test(entry.name) && file !== self) {
        seen += 1;
        const line = fs.readFileSync(file, 'utf8').split('\n').findIndex(l => old.test(l));
        assert.equal(line, -1, `${shown}:${line + 1}`);
      }
    }
  };
  for (const dir of ['src', 'app']) walk(path.join(ROOT, dir));
  assert.ok(seen > 300, `only ${seen} files read`);
});

console.log(`\n${passed} checks passed`);
